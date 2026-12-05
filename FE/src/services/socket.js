import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5001';

let socketInstance = null;

export const getSocket = () => {
  const token = localStorage.getItem('token');
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      auth: { token },
    });
  } else if (socketInstance.auth?.token !== token) {
    socketInstance.auth = { token };
    if (socketInstance.connected) {
      socketInstance.disconnect();
    }
    socketInstance.connect();
  }
  return socketInstance;
};

export const disconnectSocket = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
};
