import { NextApiRequest, NextApiResponse } from 'next'
import { getServerSession } from 'next-auth'
import { authOptions } from '../auth/[...nextauth]'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'DELETE') {
    return res.status(405).json({ message: 'Method not allowed' })
  }

  try {
    const session = await getServerSession(req, res, authOptions)
    
    if (!session?.user?.email) {
      return res.status(401).json({ message: 'Unauthorized' })
    }

    // Check if user is admin
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user || user.role !== 'ADMIN') {
      return res.status(403).json({ message: 'Forbidden - Admin access required' })
    }

    const { registrationId } = req.body

    if (!registrationId) {
      return res.status(400).json({ message: 'Registration ID is required' })
    }

    // Find the registration to ensure it exists and get coach info
    const registration = await prisma.registration.findUnique({
      where: { id: registrationId },
      include: {
        team: {
          include: {
            coach: true
          }
        },
        event: true
      }
    })

    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' })
    }

    if (!registration.team?.coach) {
      return res.status(400).json({ message: 'This is not a coach registration' })
    }

    // Delete the registration
    await prisma.registration.delete({
      where: { id: registrationId }
    })

    // Also remove the team if it exists
    if (registration.teamId) {
      await prisma.team.delete({
        where: { id: registration.teamId }
      })
    }

    res.status(200).json({ 
      message: 'Coach removed from event successfully',
      coachName: `${registration.team.coach.firstName} ${registration.team.coach.lastName}`,
      eventName: registration.event.name
    })

  } catch (error) {
    console.error('Error removing coach from event:', error)
    res.status(500).json({ message: 'Internal server error' })
  } finally {
    await prisma.$disconnect()
  }
}