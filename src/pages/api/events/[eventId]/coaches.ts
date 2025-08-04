import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '@/lib/prisma'
import { verifyToken } from '@/lib/auth'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' })
  }

  try {
    const { eventId } = req.query
    const token = req.headers.authorization?.replace('Bearer ', '')
    
    if (!token) {
      return res.status(401).json({ message: 'Unauthorized' })
    }

    const decoded = verifyToken(token)
    if (!decoded) {
      return res.status(401).json({ message: 'Invalid token' })
    }

    // Get coaches who have approved registrations for this event
    const approvedCoaches = await prisma.registration.findMany({
      where: {
        eventId: eventId as string,
        status: 'APPROVED',
        team: {
          isNot: null
        }
      },
      include: {
        team: {
          include: {
            coach: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true
              }
            }
          }
        }
      }
    })

    const coaches = approvedCoaches.map((registration: { team: any }) => ({
      id: registration.team!.coach.id,
      firstName: registration.team!.coach.firstName,
      lastName: registration.team!.coach.lastName,
      email: registration.team!.coach.email,
      teamName: registration.team!.name
    }))

    // Remove duplicates (in case a coach has multiple approved registrations)
    const uniqueCoaches = coaches.filter((coach: { id: any }, index: any, self: any[]) =>
      index === self.findIndex((c: { id: any }) => c.id === coach.id)
    )

    return res.status(200).json(uniqueCoaches)
  } catch (error) {
    console.error('Get coaches API error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
}