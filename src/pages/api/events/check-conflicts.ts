import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '@/lib/prisma'
import { verifyToken } from '@/lib/auth'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' })
  }

  try {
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

    const { date, location } = req.query

    if (!date || !location) {
      return res.status(400).json({ message: 'Date and location are required' })
    }

    // Find events on the same date and location
    const conflictingEvents = await prisma.event.findMany({
      where: {
        location: location as string,
        startDate: {
          gte: new Date(`${date}T00:00:00`),
          lt: new Date(`${date}T23:59:59`)
        }
      },
      select: {
        timeSlot: true,
        name: true
      }
    })

    const bookedSlots = conflictingEvents
      .filter((event: { timeSlot: any }) => event.timeSlot)
      .map((event: { timeSlot: any }) => event.timeSlot)

    return res.status(200).json({
      bookedSlots,
      conflicts: conflictingEvents
    })
  } catch (error) {
    console.error('Check conflicts API error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
}