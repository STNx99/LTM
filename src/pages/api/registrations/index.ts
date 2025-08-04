import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '@/lib/prisma'
import { verifyToken } from '@/lib/auth'
import { Server as NetServer } from 'http'
import { Server as ServerIO } from 'socket.io'

interface NextApiResponseWithSocket extends Omit<NextApiResponse, 'socket'> {
  socket: NextApiResponse['socket'] & {
    server: NetServer & {
      io?: ServerIO
    }
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponseWithSocket) {
  try {
    if (req.method === 'GET') {
      // Get user's registrations based on token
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

      if (!user) {
        return res.status(404).json({ message: 'User not found' })
      }

      let registrations
      if (user.role === 'ADMIN') {
        // Admin sees all registrations for approval
        registrations = await prisma.registration.findMany({
          include: {
            event: true,
            user: {
              select: { firstName: true, lastName: true, email: true, role: true }
            },
            team: {
              include: {
                coach: {
                  select: { firstName: true, lastName: true, email: true }
                },
                members: {
                  include: {
                    player: {
                      select: { firstName: true, lastName: true, email: true }
                    }
                  }
                }
              }
            }
          },
          orderBy: { createdAt: 'desc' }
        })
      } else if (user.role === 'COACH') {
        // Coach sees their team registrations + athlete requests
        registrations = await prisma.registration.findMany({
          where: { 
            OR: [
              // Their team registrations
              { team: { coachId: decoded.userId } },
              // Athletes requesting to join their teams
              { 
                team: { coachId: decoded.userId },
                user: { isNot: null }
              }
            ]
          },
          include: {
            event: true,
            user: {
              select: { firstName: true, lastName: true, email: true, role: true }
            },
            team: {
              select: { name: true, coachId: true }
            }
          },
          orderBy: { createdAt: 'desc' }
        })
      } else {
        // Athletes see their own registrations
        registrations = await prisma.registration.findMany({
          where: { userId: decoded.userId },
          include: {
            event: true,
            user: {
              select: { firstName: true, lastName: true, email: true, role: true }
            },
            team: {
              include: {
                coach: {
                  select: { firstName: true, lastName: true, email: true }
                }
              }
            }
          },
          orderBy: { createdAt: 'desc' }
        })
      }

      return res.status(200).json(registrations)
    }

    if (req.method === 'POST') {
      // Create new registration with detailed business flow
      const token = req.headers.authorization?.replace('Bearer ', '')
      if (!token) {
        return res.status(401).json({ message: 'Unauthorized' })
      }

      const decoded = verifyToken(token)
      if (!decoded) {
        return res.status(401).json({ message: 'Invalid token' })
      }

      const { eventId, teamName, expectedMembers, coachId, position, jerseyNumber } = req.body

      if (!eventId) {
        return res.status(400).json({ message: 'Event ID is required' })
      }

      const user = await prisma.user.findUnique({
        where: { id: decoded.userId }
      })

      if (!user) {
        return res.status(404).json({ message: 'User not found' })
      }

      const event = await prisma.event.findUnique({
        where: { id: eventId }
      })

      if (!event) {
        return res.status(404).json({ message: 'Event not found' })
      }

      // Check if registration is open
      if (event.registrationStartDate && event.registrationEndDate) {
        const now = new Date()
        const startDate = new Date(event.registrationStartDate)
        const endDate = new Date(event.registrationEndDate)
        
        if (now < startDate || now > endDate) {
          return res.status(400).json({ message: 'Registration period is not active' })
        }
      }

      let registration
      const io = res.socket.server.io

      if (user.role === 'COACH') {
        // COACH FLOW: Register team with name and expected members
        if (!teamName || !expectedMembers) {
          return res.status(400).json({ message: 'Team name and expected members are required' })
        }

        // Check for duplicate team name
        const existingTeam = await prisma.team.findFirst({
          where: {
            name: teamName,
            registrations: {
              some: { eventId }
            }
          }
        })

        if (existingTeam) {
          return res.status(400).json({ message: 'Team name already exists for this tournament' })
        }

        // Check for existing registration
        const existingRegistration = await prisma.registration.findFirst({
          where: {
            eventId,
            team: { coachId: decoded.userId }
          }
        })

        if (existingRegistration) {
          return res.status(400).json({ message: 'You have already registered a team for this event' })
        }

        // Create team and registration
        const team = await prisma.team.create({
          data: {
            name: teamName,
            coachId: decoded.userId,
            expectedMembers: parseInt(expectedMembers)
          }
        })

        registration = await prisma.registration.create({
          data: {
            eventId,
            teamId: team.id,
            status: 'PENDING'
          },
          include: {
            event: true,
            team: {
              include: {
                coach: {
                  select: { firstName: true, lastName: true, email: true }
                }
              }
            }
          }
        })

        // Notify all admins about coach registration (for approval)
        const admins = await prisma.user.findMany({
          where: { role: 'ADMIN' }
        })

        for (const admin of admins) {
          await prisma.notification.create({
            data: {
              userId: admin.id,
              title: 'New Coach Registration',
              message: `Coach ${user.firstName} ${user.lastName} has registered team "${teamName}" for ${event.name}`,
              type: 'REGISTRATION_CONFIRMATION'
            }
          })

          // Send real-time notification to admin
          if (io) {
            io.to(`user_${admin.id}`).emit('notification', {
              title: 'New Coach Registration',
              message: `Coach ${user.firstName} ${user.lastName} has registered team "${teamName}" for ${event.name}`,
              type: 'REGISTRATION_CONFIRMATION',
              timestamp: new Date()
            })
          }
        }

        // Send confirmation to coach
        if (io) {
          io.to(`user_${decoded.userId}`).emit('registration_created', {
            registration,
            message: `Successfully registered team "${teamName}" for ${event.name}. Awaiting admin approval.`
          })
        }

      } else if (user.role === 'ATHLETE') {
        // ATHLETE FLOW: Join approved coach's team
        if (!coachId) {
          return res.status(400).json({ message: 'Coach selection is required' })
        }

        // Check if coach has an approved team for this event
        const coachTeam = await prisma.team.findFirst({
          where: {
            coachId,
            registrations: {
              some: { 
                eventId,
                status: 'APPROVED'
              }
            }
          },
          include: {
            coach: true
          }
        })

        if (!coachTeam) {
          return res.status(404).json({ message: 'Coach team not found or not yet approved for this event' })
        }

        // Check if athlete already registered for this event
        const existingRegistration = await prisma.registration.findFirst({
          where: {
            eventId,
            userId: decoded.userId
          }
        })

        if (existingRegistration) {
          return res.status(400).json({ message: 'You are already registered for this event' })
        }

        // Create team membership first
        await prisma.teamMember.create({
          data: {
            teamId: coachTeam.id,
            playerId: decoded.userId,
            position: position || null,
            jerseyNumber: jerseyNumber || null
          }
        })

        // Create registration for athlete
        registration = await prisma.registration.create({
          data: {
            eventId,
            userId: decoded.userId,
            teamId: coachTeam.id,
            status: 'PENDING'
          },
          include: {
            event: true,
            user: {
              select: { firstName: true, lastName: true, email: true }
            },
            team: {
              include: {
                coach: {
                  select: { firstName: true, lastName: true, email: true }
                }
              }
            }
          }
        })

        // Notify coach about athlete registration (for approval)
        await prisma.notification.create({
          data: {
            userId: coachId,
            title: 'New Athlete Registration',
            message: `${user.firstName} ${user.lastName} wants to join your team for ${event.name}`,
            type: 'REGISTRATION_CONFIRMATION'
          }
        })

        if (io) {
          // Notify coach
          io.to(`user_${coachId}`).emit('notification', {
            title: 'New Athlete Registration',
            message: `${user.firstName} ${user.lastName} wants to join your team for ${event.name}`,
            type: 'REGISTRATION_CONFIRMATION',
            timestamp: new Date()
          })

          // Send detailed athlete info to coach
          io.to(`user_${coachId}`).emit('athlete_registration', {
            registration,
            athlete: {
              firstName: user.firstName,
              lastName: user.lastName,
              position: position || 'Not specified',
              jerseyNumber: jerseyNumber || 'Not specified'
            }
          })

          // Confirm to athlete
          io.to(`user_${decoded.userId}`).emit('registration_created', {
            registration,
            message: `Successfully sent join request to ${coachTeam.coach.firstName} ${coachTeam.coach.lastName}. Awaiting coach approval.`
          })
        }

      } else {
        return res.status(403).json({ message: 'Invalid user role for registration' })
      }

      return res.status(201).json(registration)
    }

    if (req.method === 'PATCH') {
      // APPROVAL WORKFLOW: Update registration status (approve/reject)
      const token = req.headers.authorization?.replace('Bearer ', '')
      if (!token) {
        return res.status(401).json({ message: 'Unauthorized' })
      }

      const decoded = verifyToken(token)
      if (!decoded) {
        return res.status(401).json({ message: 'Invalid token' })
      }

      const { registrationId, status } = req.body

      if (!registrationId || !status) {
        return res.status(400).json({ message: 'Registration ID and status are required' })
      }

      const user = await prisma.user.findUnique({
        where: { id: decoded.userId }
      })

      if (!user) {
        return res.status(404).json({ message: 'User not found' })
      }

      const registration = await prisma.registration.findUnique({
        where: { id: registrationId },
        include: {
          event: true,
          user: true,
          team: {
            include: {
              coach: true
            }
          }
        }
      })

      if (!registration) {
        return res.status(404).json({ message: 'Registration not found' })
      }

      // Check permissions
      const canApprove = (
        (user.role === 'ADMIN') ||
        (user.role === 'COACH' && registration.team?.coachId === decoded.userId)
      )

      if (!canApprove) {
        return res.status(403).json({ message: 'You do not have permission to approve this registration' })
      }

      const updatedRegistration = await prisma.registration.update({
        where: { id: registrationId },
        data: { status },
        include: {
          event: true,
          user: true,
          team: {
            include: {
              coach: true
            }
          }
        }
      })

      const io = res.socket.server.io

      // Send notifications based on who approved and what was approved
      if (registration.user) {
        // Notification to the user whose registration was approved/rejected
        await prisma.notification.create({
          data: {
            userId: registration.user.id,
            title: `Registration ${status}`,
            message: `Your registration for ${registration.event.name} has been ${status.toLowerCase()}`,
            type: 'REGISTRATION_CONFIRMATION'
          }
        })

        if (io) {
          io.to(`user_${registration.user.id}`).emit('notification', {
            title: `Registration ${status}`,
            message: `Your registration for ${registration.event.name} has been ${status.toLowerCase()}`,
            type: 'REGISTRATION_CONFIRMATION',
            timestamp: new Date()
          })

          io.to(`user_${registration.user.id}`).emit('registration_status_updated', {
            registrationId,
            status,
            registration: updatedRegistration
          })
        }
      }

      // If admin approved coach registration, notify the coach
      if (user.role === 'ADMIN' && registration.team?.coach && status === 'APPROVED') {
        if (io) {
          io.to(`user_${registration.team.coach.id}`).emit('registration_status_updated', {
            registrationId,
            status,
            registration: updatedRegistration
          })
        }
      }

      return res.status(200).json(updatedRegistration)
    }

    return res.status(405).json({ message: 'Method not allowed' })
  } catch (error) {
    console.error('Registrations API error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
}