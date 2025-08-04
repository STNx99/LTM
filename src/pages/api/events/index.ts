import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '@/lib/prisma'
import { verifyToken } from '@/lib/auth'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') {
      // Get all events
      const events = await prisma.event.findMany({
        include: {
          registrations: {
            include: {
              user: {
                select: { firstName: true, lastName: true, email: true }
              },
              team: {
                select: { name: true }
              }
            }
          }
        },
        orderBy: { startDate: 'asc' }
      })

      return res.status(200).json(events)
    }

    if (req.method === 'POST') {
      // Create new event (Admin only)
      const token = req.headers.authorization?.replace('Bearer ', '')
      if (!token) {
        return res.status(401).json({ message: 'Unauthorized' })
      }

      const decoded = verifyToken(token)
      if (!decoded) {
        return res.status(401).json({ message: 'Invalid token' })
      }

      const user = await prisma.user.findUnique({
        where: { id: decoded.userId }
      })

      if (!user || user.role !== 'ADMIN') {
        return res.status(403).json({ message: 'Admin access required' })
      }

      const {
        name,
        description,
        sport,
        startDate,
        endDate,
        location,
        timeSlot
      } = req.body

      if (!name || !sport || !startDate || !endDate || !location) {
        return res.status(400).json({ message: 'Missing required fields' })
      }

      const event = await prisma.event.create({
        data: {
          name,
          description,
          sport,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          location,
          timeSlot
        }
      })

      return res.status(201).json(event)
    }

    return res.status(405).json({ message: 'Method not allowed' })
  } catch (error) {
    console.error('Events API error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
}