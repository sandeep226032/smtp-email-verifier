import { jest } from '@jest/globals';
import { EventEmitter } from 'events';

// 1. Mock the 'net' module to simulate TCP sockets
jest.unstable_mockModule('net', () => ({
  default: {
    createConnection: jest.fn()
  }
}));

const { checkSmtp } = await import('../src/services/smtpClient.js');
const net = (await import('net')).default;

describe('SMTP Client Service (Mocked)', () => {
  let mockSocket;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Create a fake socket using EventEmitter
    mockSocket = new EventEmitter();
    mockSocket.write = jest.fn();
    mockSocket.destroy = jest.fn();
    mockSocket.destroyed = false;

    // Tell the mock net.createConnection to return our fake socket
    net.createConnection.mockReturnValue(mockSocket);
  });

  test('should return invalid for 550 error (Mailbox does not exist)', async () => {
    const promise = checkSmtp('mx.example.com', 'test@example.com');

    // Simulate SMTP Handshake
    mockSocket.emit('connect');
    mockSocket.emit('data', '220 mx.example.com ESMTP\r\n');
    
    // After EHLO
    mockSocket.emit('data', '250-mx.example.com Hello\r\n250-SIZE 35840000\r\n250 HELP\r\n');
    
    // After MAIL FROM
    mockSocket.emit('data', '250 2.1.0 OK\r\n');
    
    // After RCPT TO (The critical part)
    mockSocket.emit('data', '550 5.1.1 The email account that you tried to reach does not exist.\r\n');

    const result = await promise;

    expect(result.result).toBe('invalid');
    expect(result.smtpCode).toBe(550);
  });

  test('should return unknown for 450 error (Greylisted/Temporary failure)', async () => {
    const promise = checkSmtp('mx.example.com', 'test@example.com');

    mockSocket.emit('connect');
    mockSocket.emit('data', '220 mx.example.com ESMTP\r\n');
    mockSocket.emit('data', '250 OK\r\n'); // EHLO
    mockSocket.emit('data', '250 OK\r\n'); // MAIL FROM
    
    // Simulate temporary failure
    mockSocket.emit('data', '450 4.2.1 The user has exceeded their quota.\r\n');

    const result = await promise;

    expect(result.result).toBe('unknown');
    expect(result.smtpCode).toBe(450);
  });

  test('should return connection_timeout when server does not respond', async () => {
    // We use a shorter timeout for testing if possible, or just mock the timer
    jest.useFakeTimers();
    
    const promise = checkSmtp('mx.example.com', 'test@example.com');
    
    // Fast-forward time by 11 seconds (exceeding SMTP_TIMEOUT of 10s)
    jest.advanceTimersByTime(11000);

    const result = await promise;

    expect(result.subresult).toBe('connection_timeout');
    expect(result.result).toBe('unknown');
    
    jest.useRealTimers();
  });
});
