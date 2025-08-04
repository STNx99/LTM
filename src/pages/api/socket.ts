import { Server as NetServer } from 'http'
import { NextApiRequest, NextApiResponse } from 'next'
import { Server as ServerIO, Socket } from 'socket.io'
import { verifyToken } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export interface NextApiResponseServerIO extends NextApiResponse {
  socket: {
    server: NetServer & {
      io?: ServerIO
    }
  }
}

interface AuthenticatedSocket extends Socket {
  userId: string
  userRole: string
}

const SocketHandler = (req: NextApiRequest, res: NextApiResponseServerIO) => {
  if (res.socket.server.io) {
    console.log('Socket is already running')
  } else {
    console.log('Socket is initializing')
    const io = new ServerIO(res.socket.server)
    res.socket.server.io = io

    io.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const token = socket.handshake.auth.token
        if (!token) {
          return next(new Error('Authentication error'))
        }

        const decoded = verifyToken(token)
        if (!decoded) {
          return next(new Error('Authentication error'))
        }

        const user = await prisma.user.findUnique({
          where: { id: decoded.userId },
          select: { id: true, firstName: true, lastName: true, role: true }
        })

        if (!user) {
          return next(new Error('User not found'))
        }

        socket.userId = user.id
        socket.userRole = user.role
        next()
      } catch (error) {
        next(new Error('Authentication error'))
      }
    })

    io.on('connection', (socket: AuthenticatedSocket) => {
      console.log(`User ${socket.userId} connected`)

      // Join user to their personal room for notifications
      socket.join(`user_${socket.userId}`)

      // Join admin users to admin room
      if (socket.userRole === 'ADMIN') {
        socket.join('admins')
      }

      socket.on('disconnect', () => {
        console.log(`User ${socket.userId} disconnected`)
      })

      // Handle event creation notifications
      socket.on('event_created', async (data) => {
        if (socket.userRole !== 'ADMIN') {
          return socket.emit('error', { message: 'Unauthorized' })
        }

        // Broadcast to all users about new event
        io.emit('new_event', data)
      })

      // Handle registration notifications
      socket.on('registration_update', async (data) => {
        try {
          const { userId, message, type } = data
          
          // Create notification in database
          await prisma.notification.create({
            data: {
              userId,
              title: 'Registration Update',
              message,
              type: type || 'REGISTRATION_CONFIRMATION'
            }
          })

          // Send real-time notification
          io.to(`user_${userId}`).emit('notification', {
            title: 'Registration Update',
            message,
            type: type || 'REGISTRATION_CONFIRMATION',
            timestamp: new Date()
          })
        } catch (error) {
          socket.emit('error', { message: 'Failed to send notification' })
        }
      })
    })
  }
  res.status(200).json({ success: true })
}

export default SocketHandler