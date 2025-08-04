import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { io, Socket } from 'socket.io-client'
import { useAuth } from './AuthContext'

interface Notification {
  id?: string
  title: string
  message: string
  type: string
  read: boolean
  timestamp: Date
}

interface SocketContextType {
  socket: Socket | null
  connected: boolean
  notifications: Notification[]
  markNotificationAsRead: (id: string) => void
  onRegistrationCreated: (callback: (data: any) => void) => void
  onRegistrationStatusUpdated: (callback: (data: any) => void) => void
  onAthleteRegistration: (callback: (data: any) => void) => void
}

const SocketContext = createContext<SocketContextType | undefined>(undefined)

export const useSocket = () => {
  const context = useContext(SocketContext)
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider')
  }
  return context
}

interface SocketProviderProps {
  children: ReactNode
}

export const SocketProvider: React.FC<SocketProviderProps> = ({ children }) => {
  const [socket, setSocket] = useState<Socket | null>(null)
  const [connected, setConnected] = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const { user, token } = useAuth()

  useEffect(() => {
    if (user && token) {
      // Initialize socket connection
      const newSocket = io(process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000', {
        auth: {
          token: token
        }
      })

      // Initialize the socket endpoint
      fetch('/api/socket')

      newSocket.on('connect', () => {
        console.log('Connected to WebSocket server')
        setConnected(true)
      })

      newSocket.on('disconnect', () => {
        console.log('Disconnected from WebSocket server')
        setConnected(false)
      })

      newSocket.on('notification', (notification: Notification) => {
        console.log('Received notification:', notification)
        setNotifications(prev => [
          {
            ...notification,
            id: Date.now().toString(),
            read: false,
            timestamp: new Date(notification.timestamp)
          },
          ...prev
        ])
      })

      newSocket.on('error', (error) => {
        console.error('Socket error:', error)
      })

      setSocket(newSocket)

      return () => {
        newSocket.close()
        setSocket(null)
        setConnected(false)
      }
    }
  }, [user, token])

  const markNotificationAsRead = (id: string) => {
    setNotifications(prev =>
      prev.map(notification =>
        notification.id === id
          ? { ...notification, read: true }
          : notification
      )
    )
  }

  const onRegistrationCreated = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('registration_created', callback)
      return () => socket.off('registration_created', callback)
    }
  }

  const onRegistrationStatusUpdated = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('registration_status_updated', callback)
      return () => socket.off('registration_status_updated', callback)
    }
  }

  const onAthleteRegistration = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('athlete_registration', callback)
      return () => socket.off('athlete_registration', callback)
    }
  }

  const value = {
    socket,
    connected,
    notifications,
    markNotificationAsRead,
    onRegistrationCreated,
    onRegistrationStatusUpdated,
    onAthleteRegistration
  }

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
}