import { NextApiRequest, NextApiResponse } from 'next'
import { PrismaClient } from '@prisma/client'
import jwt from 'jsonwebtoken'

const prisma = new PrismaClient()

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { eventId } = req.query

  if (typeof eventId !== 'string') {
    return res.status(400).json({ message: 'Invalid event ID' })
  }

  if (req.method === 'GET') {
    // Get event details
    try {
      const event = await prisma.event.findUnique({
        where: { id: eventId },
        include: {
          registrations: {
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                  role: true
                }
              },
              team: {
                include: {
                  coach: {
                    select: {
                      id: true,
                      firstName: true,
                      lastName: true,
                      email: true
                    }
                  },
                  members: {
                    include: {
                      player: {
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
              }
            }
          },
          matches: true
        }
      })

      if (!event) {
        return res.status(404).json({ message: 'Event not found' })
      }

      res.status(200).json(event)
    } catch (error) {
      console.error('Error fetching event:', error)
      res.status(500).json({ message: 'Internal server error' })
    }
  } else if (req.method === 'PUT') {
    // Update event (only for admin)
    try {
      const token = req.headers.authorization?.replace('Bearer ', '')
      if (!token) {
        return res.status(401).json({ message: 'No token provided' })
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any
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
        registrationStartDate,
        registrationEndDate,
        maxCoaches,
        maxTeamMembers,
        maxTeams,
        maxPlayers
      } = req.body

      // Check if event exists
      const existingEvent = await prisma.event.findUnique({
        where: { id: eventId }
      })

      if (!existingEvent) {
        return res.status(404).json({ message: 'Event not found' })
      }

      // Update the event
      const updatedEvent = await prisma.event.update({
        where: { id: eventId },
        data: {
          name,
          description,
          sport,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          location,
          registrationStartDate: registrationStartDate ? new Date(registrationStartDate) : null,
          registrationEndDate: registrationEndDate ? new Date(registrationEndDate) : null,
          maxCoaches: maxCoaches || null,
          maxTeamMembers: maxTeamMembers || null,
          maxTeams: maxTeams || null,
          maxPlayers: maxPlayers || null
        }
      })

      res.status(200).json(updatedEvent)
    } catch (error) {
      console.error('Error updating event:', error)
      res.status(500).json({ message: 'Internal server error' })
    }
  } else if (req.method === 'DELETE') {
    // Delete event (only for admin)
    try {
      const token = req.headers.authorization?.replace('Bearer ', '')
      if (!token) {
        return res.status(401).json({ message: 'No token provided' })
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId }
      })

      if (!user || user.role !== 'ADMIN') {
        return res.status(403).json({ message: 'Admin access required' })
      }

      // Check if event exists
      const event = await prisma.event.findUnique({
        where: { id: eventId },
        include: {
          registrations: {
            include: {
              team: {
                include: {
                  members: true
                }
              }
            }
          },
          matches: true
        }
      })

      if (!event) {
        return res.status(404).json({ message: 'Event not found' })
      }

      // Use transaction to delete all related data
      await prisma.$transaction(async (tx: any) => {
        // 1. Delete all team members for teams in this event
        for (const registration of event.registrations) {
          if (registration.team) {
            await tx.teamMember.deleteMany({
              where: { teamId: registration.team.id }
            })
          }
        }

        // 2. Delete all teams for this event (this will cascade delete registrations)
        const teamIds = event.registrations
          .filter((reg: any) => reg.team)
          .map((reg: any) => reg.team!.id)
        
        if (teamIds.length > 0) {
          await tx.team.deleteMany({
            where: { id: { in: teamIds } }
          })
        }

        // 3. Delete any remaining registrations (individual registrations without teams)
        await tx.registration.deleteMany({
          where: { eventId: eventId }
        })

        // 4. Delete all matches for this event
        await tx.match.deleteMany({
          where: { eventId: eventId }
        })

        // 5. Finally delete the event
        await tx.event.delete({
          where: { id: eventId }
        })
      })

      res.status(200).json({ 
        message: 'Event and all related data deleted successfully',
        details: {
          registrations: event.registrations.length,
          matches: event.matches.length
        }
      })
    } catch (error) {
      console.error('Error deleting event:', error)
      res.status(500).json({ message: 'Internal server error' })
    }
  } else {
    res.setHeader('Allow', ['GET', 'PUT', 'DELETE'])
    res.status(405).json({ message: 'Method not allowed' })
  }
}