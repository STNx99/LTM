import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '@/lib/prisma'
import { verifyToken } from '@/lib/auth'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' })
  }

  try {
    const { eventId, name } = req.query
    const token = req.headers.authorization?.replace('Bearer ', '')
    
    if (!token) {
      return res.status(401).json({ message: 'Unauthorized' })
    }

    const decoded = verifyToken(token)
    if (!decoded) {
      return res.status(401).json({ message: 'Invalid token' })
    }

    if (!name) {
      return res.status(400).json({ message: 'Team name is required' })
    }

    // Check if team name already exists for this event
    const existingTeam = await prisma.team.findFirst({
      where: {
        name: name as string,
        registrations: {
          some: {
            eventId: eventId as string
          }
        }
      }
    })

    return res.status(200).json({
      isDuplicate: !!existingTeam,
      message: existingTeam ? 'Team name already exists for this tournament' : 'Team name is available'
    })
  } catch (error) {
    console.error('Check team name API error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
}