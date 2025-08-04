import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useSocket } from '@/contexts/SocketContext'
import { useRouter } from 'next/router'
import CreateEventModal from '@/components/CreateEventModal'
import EventDetailsModal from '@/components/EventDetailsModal'
import AdminCoachManagement from '@/components/AdminCoachManagement'
import CoachAthleteManagement from '@/components/CoachAthleteManagement'

interface Event {
  id: string
  name: string
  description: string
  sport: string
  startDate: string
  endDate: string
  location: string
  timeSlot?: string
  registrationStartDate?: string
  registrationEndDate?: string
  maxCoaches?: number
  maxTeamMembers?: number
  maxTeams?: number
  maxPlayers?: number
  status: string
  registrations: any[]
  matches: any[]
}

interface Registration {
  id: string
  status: string
  eventId: string
  createdAt: string
  event: Event
  user?: {
    firstName: string
    lastName: string
    email: string
    role: string
  }
  team?: {
    name: string
    coach?: {
      firstName: string
      lastName: string
      email: string
    }
    members?: Array<{
      player: {
        firstName: string
        lastName: string
        email: string
      }
      position?: string
      jerseyNumber?: string
    }>
  }
}

export default function Dashboard() {
  const { user, logout, token } = useAuth()
  const { 
    notifications, 
    markNotificationAsRead, 
    onRegistrationCreated,
    onRegistrationStatusUpdated,
    onAthleteRegistration
  } = useSocket()
  
  const [events, setEvents] = useState<Event[]>([])
  const [registrations, setRegistrations] = useState<Registration[]>([])
  const [pendingApprovals, setPendingApprovals] = useState<Registration[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEventDetails, setShowEventDetails] = useState(false)
  const [editingEvent, setEditingEvent] = useState<Event | null>(null)
  const [showEditModal, setShowEditModal] = useState(false)
  const [deletingEvent, setDeletingEvent] = useState<Event | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [notificationMessage, setNotificationMessage] = useState<{
    type: 'success' | 'error' | 'info'
    message: string
  } | null>(null)
  const router = useRouter()

  useEffect(() => {
    if (!user) {
      router.push('/login')
      return
    }

    fetchData()

    // Real-time event listeners
    try {
      if (onRegistrationCreated) {
        onRegistrationCreated((data) => {
          console.log('Registration created received:', data)
          fetchData()
          setNotificationMessage({
            type: 'success',
            message: data.message || 'Registration successful!'
          })
        })
      }

      if (onRegistrationStatusUpdated) {
        onRegistrationStatusUpdated((data) => {
          console.log('Registration status updated:', data)
          fetchData()
          setNotificationMessage({
            type: 'info',
            message: `Registration ${data.status.toLowerCase()} successfully`
          })
        })
      }

      if (onAthleteRegistration) {
        onAthleteRegistration((data) => {
          console.log('Athlete registration received:', data)
          if (user?.role === 'COACH') {
            fetchData()
            setNotificationMessage({
              type: 'info',
              message: `New athlete ${data.athlete.firstName} ${data.athlete.lastName} wants to join your team`
            })
          }
        })
      }
    } catch (error) {
      console.error('Socket listener setup error:', error)
    }

    return () => {
      // Cleanup will be handled by socket context
    }
  }, [user, token])

  // Clear notification message after 5 seconds
  useEffect(() => {
    if (notificationMessage) {
      const timer = setTimeout(() => {
        setNotificationMessage(null)
      }, 5000)
      return () => clearTimeout(timer)
    }
  }, [notificationMessage])

  const fetchData = async () => {
    try {
      setLoading(true)
      
      // Fetch events
      try {
        const eventsResponse = await fetch('/api/events')
        if (eventsResponse.ok) {
          const eventsData = await eventsResponse.json()
          setEvents(eventsData)
        }
      } catch (eventsError) {
        console.error('Events fetch error:', eventsError)
      }

      // Fetch registrations if user is authenticated
      if (token) {
        try {
          const registrationsResponse = await fetch('/api/registrations', {
            headers: { Authorization: `Bearer ${token}` }
          })
          if (registrationsResponse.ok) {
            const registrationsData = await registrationsResponse.json()
            setRegistrations(registrationsData)
            
            // Filter pending approvals based on user role
            if (user?.role === 'ADMIN') {
              // Admin sees pending coach registrations
              const pendingCoachApprovals = registrationsData.filter((reg: Registration) => 
                reg.status === 'PENDING' && reg.team && !reg.user
              )
              setPendingApprovals(pendingCoachApprovals)
            } else if (user?.role === 'COACH') {
              // Coach sees pending athlete approvals for their teams
              const pendingAthleteApprovals = registrationsData.filter((reg: Registration) => 
                reg.status === 'PENDING' && reg.user && reg.team
              )
              setPendingApprovals(pendingAthleteApprovals)
            }
          }
        } catch (registrationsError) {
          console.error('Registrations fetch error:', registrationsError)
        }
      }
    } catch (error) {
      console.error('General error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleApproveRegistration = async (registrationId: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      const response = await fetch('/api/registrations', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ registrationId, status })
      })

      if (response.ok) {
        setNotificationMessage({
          type: 'success',
          message: `Registration ${status.toLowerCase()} successfully`
        })
        fetchData()
      } else {
        const error = await response.json()
        setNotificationMessage({
          type: 'error',
          message: error.message
        })
      }
    } catch (error) {
      console.error('Approval error:', error)
      setNotificationMessage({
        type: 'error',
        message: 'Failed to update registration status'
      })
    }
  }

  const getRegistrationStatusBadge = (status: string) => {
    const baseClasses = "px-3 py-1 rounded-full text-xs font-bold"
    switch (status) {
      case 'APPROVED':
        return `${baseClasses} bg-green-100 text-green-800`
      case 'PENDING':
        return `${baseClasses} bg-yellow-100 text-yellow-800`
      case 'REJECTED':
        return `${baseClasses} bg-red-100 text-red-800`
      default:
        return `${baseClasses} bg-gray-100 text-gray-800`
    }
  }

  const getUserRegistrations = () => {
    return registrations.filter(reg => {
      if (user?.role === 'ADMIN') return true
      if (user?.role === 'COACH') return reg.team?.coach?.email === user.email || (reg.team && !reg.user)
      if (user?.role === 'ATHLETE') return reg.user?.email === user.email
      return false
    })
  }

  const handleEventClick = (event: Event) => {
    setSelectedEvent(event)
    setShowEventDetails(true)
  }

  const getFilteredEvents = () => {
    if (user?.role === 'ADMIN') {
      return events // Admin sees all events
    } else if (user?.role === 'COACH') {
      // Coach sees events they've registered for
      const coachEventIds = registrations
        .filter(reg => reg.team?.coach?.email === user.email)
        .map(reg => reg.eventId)
      return events.filter(event => 
        coachEventIds.includes(event.id) || 
        new Date(event.startDate) >= new Date() // Also show upcoming events
      )
    } else {
      // Athlete sees all available events
      return events.filter(event => new Date(event.startDate) >= new Date())
    }
  }

  const handleEditEvent = (event: Event, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditingEvent(event)
    setShowEditModal(true)
  }

  const handleDeleteEvent = (event: Event, e: React.MouseEvent) => {
    e.stopPropagation()
    setDeletingEvent(event)
    setShowDeleteConfirm(true)
  }

  const confirmDeleteEvent = async () => {
    if (!deletingEvent || !token) return

    try {
      const response = await fetch(`/api/events/${deletingEvent.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      if (response.ok) {
        setNotificationMessage({
          type: 'success',
          message: 'Event deleted successfully'
        })
        fetchData()
      } else {
        const error = await response.json()
        setNotificationMessage({
          type: 'error',
          message: error.message || 'Failed to delete event'
        })
      }
    } catch (error) {
      console.error('Delete event error:', error)
      setNotificationMessage({
        type: 'error',
        message: 'Failed to delete event'
      })
    } finally {
      setShowDeleteConfirm(false)
      setDeletingEvent(null)
    }
  }

  if (!user) {
    return null
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                Sports Tournament Dashboard
              </h1>
              <p className="text-sm text-gray-600">
                Welcome back, {user.firstName} {user.lastName} ({user.role})
              </p>
            </div>
            <div className="flex items-center space-x-4">
              {/* Add Event Button for Admin */}
              {user.role === 'ADMIN' && (
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 flex items-center font-medium shadow-lg transform hover:scale-105 transition-all duration-200"
                >
                  <span className="mr-2 text-lg">+</span>
                  Add Event
                </button>
              )}
              
              {/* Notifications */}
              <div className="relative">
                <button 
                  className="bg-gray-100 p-3 rounded-full hover:bg-gray-200 transition-colors"
                  onClick={() => setActiveTab('notifications')}
                >
                  <span className="text-lg">🔔</span>
                  {notifications.filter(n => !n.read).length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center font-bold">
                      {notifications.filter(n => !n.read).length}
                    </span>
                  )}
                </button>
              </div>

              {/* Pending Approvals Badge */}
              {pendingApprovals.length > 0 && (
                <div className="relative">
                  <button 
                    className="bg-orange-100 text-orange-800 px-4 py-2 rounded-lg hover:bg-orange-200 transition-colors font-medium"
                    onClick={() => setActiveTab(user.role === 'ADMIN' ? 'coach-management' : 'athlete-management')}
                  >
                    <span className="mr-2">⏳</span>
                    {pendingApprovals.length} Pending Approval{pendingApprovals.length !== 1 ? 's' : ''}
                  </button>
                </div>
              )}

              <button
                onClick={logout}
                className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Notification banner */}
      {notificationMessage && (
        <div className={`${
          notificationMessage.type === 'success' ? 'bg-green-100 border-green-500 text-green-700' :
          notificationMessage.type === 'error' ? 'bg-red-100 border-red-500 text-red-700' :
          'bg-blue-100 border-blue-500 text-blue-700'
        } border-l-4 p-4 mx-4 mt-4 rounded shadow-md`}>
          <div className="flex justify-between items-center">
            <p className="font-medium">{notificationMessage.message}</p>
            <button 
              onClick={() => setNotificationMessage(null)}
              className="text-lg font-bold opacity-70 hover:opacity-100 ml-4"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Navigation Tabs */}
        <div className="border-b border-gray-200 mb-8">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('overview')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'overview'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Overview
            </button>

            <button
              onClick={() => setActiveTab('events')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'events'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {user.role === 'ADMIN' ? 'All Events' : user.role === 'COACH' ? 'My Events' : 'Available Events'}
            </button>

            <button
              onClick={() => setActiveTab('registrations')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'registrations'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              My Registrations
              {getUserRegistrations().length > 0 && (
                <span className="ml-2 bg-indigo-100 text-indigo-600 text-xs rounded-full px-2 py-1">
                  {getUserRegistrations().length}
                </span>
              )}
            </button>

            {user.role === 'ADMIN' && (
              <button
                onClick={() => setActiveTab('coach-management')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'coach-management'
                    ? 'border-indigo-500 text-indigo-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Coach Management
                {pendingApprovals.length > 0 && (
                  <span className="ml-2 bg-orange-500 text-white text-xs rounded-full px-2 py-1">
                    {pendingApprovals.length}
                  </span>
                )}
              </button>
            )}

            {user.role === 'COACH' && (
              <button
                onClick={() => setActiveTab('athlete-management')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'athlete-management'
                    ? 'border-indigo-500 text-indigo-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Athlete Management
                {pendingApprovals.length > 0 && (
                  <span className="ml-2 bg-orange-500 text-white text-xs rounded-full px-2 py-1">
                    {pendingApprovals.length}
                  </span>
                )}
              </button>
            )}

            <button
              onClick={() => setActiveTab('notifications')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'notifications'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Notifications
              {notifications.filter(n => !n.read).length > 0 && (
                <span className="ml-2 bg-red-500 text-white text-xs rounded-full px-2 py-1">
                  {notifications.filter(n => !n.read).length}
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Content */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* Role-specific overview content */}
            {/* ...existing overview code... */}
          </div>
        )}

        {activeTab === 'events' && (
          <div>
            <div className="mb-6">
              <h2 className="text-xl font-semibold text-gray-900">
                {user.role === 'ADMIN' ? 'Manage Events' : 'Available Events'}
              </h2>
              <p className="text-gray-600">
                {user.role === 'ADMIN' 
                  ? 'Create and manage tournament events' 
                  : 'Browse and register for upcoming tournaments'
                }
              </p>
            </div>

            {getFilteredEvents().length === 0 ? (
              <div className="text-center py-12">
                <div className="text-gray-400 text-6xl mb-4">🏆</div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No events yet</h3>
                <p className="text-gray-500">
                  {user.role === 'ADMIN' 
                    ? 'Get started by creating your first tournament event.' 
                    : 'Check back later for upcoming tournaments.'
                  }
                </p>
                {user.role === 'ADMIN' && (
                  <button
                    onClick={() => setShowCreateModal(true)}
                    className="mt-4 bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
                  >
                    Create First Event
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {getFilteredEvents().map((event) => (
                  <div 
                    key={event.id} 
                    className="bg-white rounded-lg shadow-md p-6 cursor-pointer hover:shadow-lg transition-shadow"
                    onClick={() => handleEventClick(event)}
                  >
                    <div className="flex justify-between items-start mb-3">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {event.name}
                      </h3>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        new Date(event.startDate) > new Date() 
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {new Date(event.startDate) > new Date() ? 'Upcoming' : 'Past'}
                      </span>
                    </div>
                    
                    <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                      {event.description}
                    </p>
                    
                    <div className="space-y-2 text-sm text-gray-600">
                      <div className="flex items-center">
                        <span className="font-medium mr-2">🏃‍♂️</span>
                        <span className="capitalize">{event.sport}</span>
                      </div>
                      <div className="flex items-center">
                        <span className="font-medium mr-2">📅</span>
                        <span>{new Date(event.startDate).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center">
                        <span className="font-medium mr-2">📍</span>
                        <span>{event.location}</span>
                      </div>
                      {event.timeSlot && (
                        <div className="flex items-center">
                          <span className="font-medium mr-2">⏰</span>
                          <span>{event.timeSlot}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-500">
                          {event.registrations?.length || 0} registered
                        </span>
                        <span className="text-indigo-600 font-medium">
                          View Details →
                        </span>
                      </div>
                    </div>

                    {user.role === 'ADMIN' && (
                      <div className="mt-4 flex space-x-2">
                        <button
                          onClick={(e) => handleEditEvent(event, e)}
                          className="bg-yellow-100 text-yellow-800 px-4 py-2 rounded-md hover:bg-yellow-200 transition-colors text-sm font-medium flex items-center"
                        >
                          <span className="mr-1">✏️</span>
                          Edit
                        </button>
                        <button
                          onClick={(e) => handleDeleteEvent(event, e)}
                          className="bg-red-100 text-red-800 px-4 py-2 rounded-md hover:bg-red-200 transition-colors text-sm font-medium flex items-center"
                        >
                          <span className="mr-1">🗑️</span>
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'registrations' && (
          <div>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900">My Registrations</h2>
              <p className="text-gray-600 mt-2">
                {user.role === 'ADMIN' ? 'All system registrations' : 'Your tournament registrations and their current status'}
              </p>
            </div>

            {getUserRegistrations().length === 0 ? (
              <div className="text-center py-12">
                <div className="text-gray-400 text-6xl mb-4">📋</div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No registrations yet</h3>
                <p className="text-gray-500">
                  {user.role === 'ATHLETE' ? 'Browse events and register to join teams' : 'Register for tournaments to get started'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {getUserRegistrations().map((registration) => (
                  <div key={registration.id} className="bg-white rounded-lg shadow-md p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          {registration.event.name}
                        </h3>
                        <p className="text-gray-600 text-sm">
                          {registration.team ? `Team: ${registration.team.name}` : 'Individual Registration'}
                        </p>
                      </div>
                      <span className={getRegistrationStatusBadge(registration.status)}>
                        {registration.status}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-600">
                      <div>
                        <span className="font-medium">Event Date:</span>
                        <p>{new Date(registration.event.startDate).toLocaleDateString()}</p>
                      </div>
                      <div>
                        <span className="font-medium">Location:</span>
                        <p>{registration.event.location}</p>
                      </div>
                      <div>
                        <span className="font-medium">Registered:</span>
                        <p>{new Date(registration.createdAt).toLocaleDateString()}</p>
                      </div>
                    </div>

                    {registration.team?.coach && user.role === 'ATHLETE' && (
                      <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                        <p className="text-sm text-blue-800">
                          <span className="font-medium">Coach:</span> {registration.team.coach.firstName} {registration.team.coach.lastName}
                        </p>
                        <p className="text-sm text-blue-600">{registration.team.coach.email}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'coach-management' && user.role === 'ADMIN' && (
          <AdminCoachManagement 
            registrations={registrations}
            onApprove={handleApproveRegistration}
          />
        )}

        {activeTab === 'athlete-management' && user.role === 'COACH' && (
          <CoachAthleteManagement 
            registrations={registrations}
            onApprove={handleApproveRegistration}
          />
        )}

        {activeTab === 'notifications' && (
          <div>
            <div className="mb-6">
              <h2 className="text-xl font-semibold text-gray-900">Notifications</h2>
              <p className="text-gray-600">Stay updated with real-time event and registration notifications</p>
            </div>

            <div className="space-y-4">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`bg-white rounded-lg shadow-md p-6 cursor-pointer transition-all ${
                    !notification.read ? 'border-l-4 border-indigo-500 shadow-lg' : ''
                  }`}
                  onClick={() => notification.id && markNotificationAsRead(notification.id)}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900 flex items-center">
                        {notification.title}
                        {!notification.read && (
                          <span className="ml-2 w-2 h-2 bg-indigo-500 rounded-full"></span>
                        )}
                      </h3>
                      <p className="text-gray-600 mt-1">{notification.message}</p>
                      <p className="text-sm text-gray-400 mt-2">
                        {new Date(notification.timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
              
              {notifications.length === 0 && (
                <div className="text-center py-8">
                  <div className="text-gray-400 text-6xl mb-4">🔔</div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No notifications yet</h3>
                  <p className="text-gray-500">You'll receive real-time notifications for registrations, approvals, and event updates.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      <CreateEventModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={fetchData}
        token={token || ''}
      />

      <EventDetailsModal
        event={selectedEvent}
        isOpen={showEventDetails}
        onClose={() => {
          setShowEventDetails(false)
          setSelectedEvent(null)
        }}
        onSuccess={fetchData}
      />

      {/* Edit Event Modal */}
      {showEditModal && editingEvent && (
        <CreateEventModal
          isOpen={showEditModal}
          onClose={() => {
            setShowEditModal(false)
            setEditingEvent(null)
          }}
          onSuccess={fetchData}
          token={token || ''}
          // editEvent={editingEvent}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && deletingEvent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Confirm Delete Event
            </h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete "{deletingEvent.name}"? This action cannot be undone and will also delete all associated registrations.
            </p>
            <div className="flex justify-end space-x-4">
              <button
                onClick={() => {
                  setShowDeleteConfirm(false)
                  setDeletingEvent(null)
                }}
                className="px-4 py-2 text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteEvent}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
              >
                Delete Event
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}