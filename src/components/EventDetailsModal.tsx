import { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'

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
}

interface Coach {
  id: string
  firstName: string
  lastName: string
  email: string
  teamName?: string
}

interface EventDetailsModalProps {
  event: Event | null
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export default function EventDetailsModal({ event, isOpen, onClose, onSuccess }: EventDetailsModalProps) {
  const { user, token } = useAuth()
  const [showRegistrationForm, setShowRegistrationForm] = useState(false)
  const [coaches, setCoaches] = useState<Coach[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({})
  
  // Registration form data
  const [registrationData, setRegistrationData] = useState({
    teamName: '',
    expectedMembers: '',
    coachId: '',
    position: '',
    jerseyNumber: ''
  })

  useEffect(() => {
    if (isOpen && event && user?.role === 'ATHLETE') {
      fetchAvailableCoaches()
    }
  }, [isOpen, event, user])

  const fetchAvailableCoaches = async () => {
    if (!event || !token) return

    try {
      const response = await fetch(`/api/events/${event.id}/coaches`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      
      if (response.ok) {
        const coachesData = await response.json()
        setCoaches(coachesData)
      }
    } catch (error) {
      console.error('Failed to fetch coaches:', error)
    }
  }

  const validateRegistration = async () => {
    const errors: {[key: string]: string} = {}

    if (user?.role === 'COACH') {
      if (!registrationData.teamName.trim()) {
        errors.teamName = 'Team name is required'
      } else {
        // Check for duplicate team names in this tournament
        const duplicateCheck = await checkTeamNameDuplicate(registrationData.teamName)
        if (duplicateCheck.isDuplicate) {
          errors.teamName = 'This team name is already taken for this tournament'
        }
      }

      if (!registrationData.expectedMembers || parseInt(registrationData.expectedMembers) < 1) {
        errors.expectedMembers = 'Expected number of members must be at least 1'
      }

      if (event?.maxTeamMembers && parseInt(registrationData.expectedMembers) > event.maxTeamMembers) {
        errors.expectedMembers = `Maximum ${event.maxTeamMembers} team members allowed`
      }
    }

    if (user?.role === 'ATHLETE') {
      if (!registrationData.coachId) {
        errors.coachId = 'Please select a coach to join their team'
      }
    }

    setValidationErrors(errors)
    return Object.keys(errors).length === 0
  }

  const checkTeamNameDuplicate = async (teamName: string) => {
    try {
      const response = await fetch(`/api/events/${event?.id}/check-team-name?name=${encodeURIComponent(teamName)}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      
      if (response.ok) {
        return await response.json()
      }
      return { isDuplicate: false }
    } catch (error) {
      console.error('Failed to check team name:', error)
      return { isDuplicate: false }
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!event || !token) return

    setError('')
    
    const isValid = await validateRegistration()
    if (!isValid) {
      setError('Please correct the highlighted errors')
      return
    }

    setLoading(true)

    try {
      let requestData: any = { eventId: event.id }

      if (user?.role === 'COACH') {
        requestData = {
          ...requestData,
          teamName: registrationData.teamName.trim(),
          expectedMembers: parseInt(registrationData.expectedMembers)
        }
      } else if (user?.role === 'ATHLETE') {
        requestData = {
          ...requestData,
          coachId: registrationData.coachId,
          position: registrationData.position.trim() || null,
          jerseyNumber: registrationData.jerseyNumber.trim() || null
        }
      }

      const response = await fetch('/api/registrations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(requestData)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Registration failed')
      }

      onSuccess()
      onClose()
      setShowRegistrationForm(false)
      setRegistrationData({
        teamName: '',
        expectedMembers: '',
        coachId: '',
        position: '',
        jerseyNumber: ''
      })
      setValidationErrors({})
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setRegistrationData(prev => ({
      ...prev,
      [name]: value
    }))

    // Clear validation error for this field
    if (validationErrors[name]) {
      setValidationErrors(prev => {
        const updated = { ...prev }
        delete updated[name]
        return updated
      })
    }
  }

  const isRegistrationOpen = () => {
    if (!event?.registrationStartDate || !event?.registrationEndDate) return true
    
    const now = new Date()
    const startDate = new Date(event.registrationStartDate)
    const endDate = new Date(event.registrationEndDate)
    
    return now >= startDate && now <= endDate
  }

  const canRegister = () => {
    return event?.status === 'UPCOMING' && isRegistrationOpen() && user && ['COACH', 'ATHLETE'].includes(user.role)
  }

  const getRegistrationStatus = () => {
    if (!event?.registrationStartDate || !event?.registrationEndDate) return 'Open'
    
    const now = new Date()
    const startDate = new Date(event.registrationStartDate)
    const endDate = new Date(event.registrationEndDate)
    
    if (now < startDate) return 'Not Started'
    if (now > endDate) return 'Closed'
    return 'Open'
  }

  if (!isOpen || !event) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-4xl w-full max-h-90vh overflow-y-auto shadow-2xl">
        <div className="p-8">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h2 className="text-3xl font-bold text-gray-900">{event.name}</h2>
              <p className="text-gray-600 mt-2">Tournament Details & Registration</p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-3xl font-light"
            >
              ×
            </button>
          </div>

          {/* Tournament Information */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {/* Left Column - Event Details */}
            <div className="space-y-6">
              <div className="bg-gray-50 rounded-lg p-6">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">Tournament Information</h3>
                
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium text-gray-700">Description</h4>
                    <p className="text-gray-600 mt-1">
                      {event.description || 'No detailed description provided. Contact the organizers for more information about rules, eligibility, and requirements.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-medium text-gray-700">Sport</h4>
                      <p className="text-gray-900 font-medium">{event.sport}</p>
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-700">Location</h4>
                      <p className="text-gray-900">{event.location}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-medium text-gray-700">Tournament Date</h4>
                      <p className="text-gray-900">
                        {new Date(event.startDate).toLocaleDateString('en-US', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                      {event.timeSlot && (
                        <p className="text-gray-600 text-sm">Time: {event.timeSlot}</p>
                      )}
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-700">Registration Status</h4>
                      <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
                        getRegistrationStatus() === 'Open' ? 'bg-green-100 text-green-800' :
                        getRegistrationStatus() === 'Not Started' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {getRegistrationStatus()}
                      </span>
                      {event.registrationStartDate && event.registrationEndDate && (
                        <p className="text-gray-600 text-sm mt-1">
                          {new Date(event.registrationStartDate).toLocaleDateString()} - {new Date(event.registrationEndDate).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Participation Limits */}
              {(event.maxCoaches || event.maxTeamMembers || event.maxTeams || event.maxPlayers) && (
                <div className="bg-blue-50 rounded-lg p-6">
                  <h4 className="font-medium text-gray-700 mb-3">Participation Limits</h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {event.maxCoaches && <span className="text-gray-600">Max Coaches: <strong>{event.maxCoaches}</strong></span>}
                    {event.maxTeamMembers && <span className="text-gray-600">Max Team Members: <strong>{event.maxTeamMembers}</strong></span>}
                    {event.maxTeams && <span className="text-gray-600">Max Teams: <strong>{event.maxTeams}</strong></span>}
                    {event.maxPlayers && <span className="text-gray-600">Max Players: <strong>{event.maxPlayers}</strong></span>}
                  </div>
                </div>
              )}

              <div className="bg-purple-50 rounded-lg p-6">
                <h4 className="font-medium text-gray-700 mb-2">Current Registrations</h4>
                <p className="text-gray-900 text-lg font-semibold">{event.registrations.length} teams registered</p>
                <p className="text-gray-600 text-sm">Teams that have successfully registered for this tournament</p>
              </div>
            </div>

            {/* Right Column - Registration Form or Status */}
            <div className="space-y-6">
              {!isRegistrationOpen() && event.registrationStartDate && event.registrationEndDate && (
                <div className="bg-yellow-50 border-l-4 border-yellow-400 p-6 rounded-lg">
                  <div className="flex items-center">
                    <span className="text-2xl mr-3">⏰</span>
                    <div>
                      <h4 className="font-medium text-yellow-800">Registration Period</h4>
                      <p className="text-yellow-700 text-sm mt-1">
                        Registration {getRegistrationStatus() === 'Not Started' ? 'opens on' : 'closed on'}: {' '}
                        {getRegistrationStatus() === 'Not Started' 
                          ? new Date(event.registrationStartDate).toLocaleDateString()
                          : new Date(event.registrationEndDate).toLocaleDateString()
                        }
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {canRegister() && !showRegistrationForm && (
                <div className="bg-indigo-50 rounded-lg p-6 text-center">
                  <div className="text-4xl mb-4">🏆</div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">
                    {user?.role === 'COACH' ? 'Register Your Team' : 'Join a Team'}
                  </h3>
                  <p className="text-gray-600 mb-6">
                    {user?.role === 'COACH' 
                      ? 'Register your team for this tournament. After registration, athletes can request to join your team.'
                      : 'Select an approved coach and join their team for this tournament.'
                    }
                  </p>
                  <button
                    onClick={() => setShowRegistrationForm(true)}
                    className="w-full bg-indigo-600 text-white py-4 px-6 rounded-lg hover:bg-indigo-700 font-medium text-lg shadow-lg transition-all duration-200 transform hover:scale-105"
                  >
                    {user?.role === 'COACH' ? 'Register Team' : 'Join Team'}
                  </button>
                </div>
              )}

              {/* Registration Form */}
              {showRegistrationForm && canRegister() && (
                <div className="bg-white border-2 border-indigo-200 rounded-lg p-6">
                  <h3 className="text-xl font-semibold mb-6 text-center">
                    {user?.role === 'COACH' ? 'Team Registration Form' : 'Join Team Request'}
                  </h3>
                  
                  {error && (
                    <div className="rounded-lg bg-red-50 border border-red-200 p-4 mb-6">
                      <div className="text-sm text-red-700 font-medium">{error}</div>
                    </div>
                  )}

                  <form onSubmit={handleRegister} className="space-y-6">
                    {user?.role === 'COACH' && (
                      <>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Team Name *
                          </label>
                          <input
                            type="text"
                            name="teamName"
                            required
                            value={registrationData.teamName}
                            onChange={handleChange}
                            className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black ${
                              validationErrors.teamName ? 'border-red-500 bg-red-50' : 'border-gray-300'
                            }`}
                            placeholder="Enter your team name (must be unique for this tournament)"
                          />
                          {validationErrors.teamName && (
                            <p className="text-red-600 text-sm mt-1">{validationErrors.teamName}</p>
                          )}
                          <p className="text-gray-500 text-sm mt-1">
                            Choose a unique name that represents your team well
                          </p>
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Expected Number of Team Members *
                          </label>
                          <input
                            type="number"
                            name="expectedMembers"
                            required
                            min="1"
                            max={event.maxTeamMembers || 100}
                            value={registrationData.expectedMembers}
                            onChange={handleChange}
                            className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black ${
                              validationErrors.expectedMembers ? 'border-red-500 bg-red-50' : 'border-gray-300'
                            }`}
                            placeholder="Number of athletes you plan to register"
                          />
                          {validationErrors.expectedMembers && (
                            <p className="text-red-600 text-sm mt-1">{validationErrors.expectedMembers}</p>
                          )}
                          {event.maxTeamMembers && (
                            <p className="text-gray-500 text-sm mt-1">
                              Maximum {event.maxTeamMembers} members per team
                            </p>
                          )}
                        </div>
                      </>
                    )}

                    {user?.role === 'ATHLETE' && (
                      <>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Select Coach & Team *
                          </label>
                          <select
                            name="coachId"
                            required
                            value={registrationData.coachId}
                            onChange={handleChange}
                            className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black ${
                              validationErrors.coachId ? 'border-red-500 bg-red-50' : 'border-gray-300'
                            }`}
                          >
                            <option value="">Choose a coach to join their team...</option>
                            {coaches.map(coach => (
                              <option key={coach.id} value={coach.id}>
                                {coach.firstName} {coach.lastName} - {coach.teamName || 'Team'} ({coach.email})
                              </option>
                            ))}
                          </select>
                          {validationErrors.coachId && (
                            <p className="text-red-600 text-sm mt-1">{validationErrors.coachId}</p>
                          )}
                          {coaches.length === 0 && (
                            <p className="text-amber-600 text-sm mt-1">
                              No approved coaches yet. Coaches need to register their teams first.
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Position (Optional)
                            </label>
                            <input
                              type="text"
                              name="position"
                              value={registrationData.position}
                              onChange={handleChange}
                              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black"
                              placeholder="e.g., Forward, Midfielder, Goalkeeper"
                            />
                          </div>

                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Jersey Number (Optional)
                            </label>
                            <input
                              type="text"
                              name="jerseyNumber"
                              value={registrationData.jerseyNumber}
                              onChange={handleChange}
                              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black"
                              placeholder="e.g., 10, 7"
                            />
                          </div>
                        </div>
                      </>
                    )}

                    <div className="flex justify-end space-x-4 pt-6">
                      <button
                        type="button"
                        onClick={() => {
                          setShowRegistrationForm(false)
                          setError('')
                          setValidationErrors({})
                        }}
                        className="px-6 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 font-medium transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="px-8 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 font-medium shadow-lg transition-all duration-200"
                      >
                        {loading ? (
                          <>
                            <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></span>
                            {user?.role === 'COACH' ? 'Registering Team...' : 'Sending Request...'}
                          </>
                        ) : (
                          user?.role === 'COACH' ? 'Confirm Team Registration' : 'Send Join Request'
                        )}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {!canRegister() && event.status === 'UPCOMING' && (
                <div className="text-center py-8 bg-gray-50 rounded-lg">
                  <div className="text-4xl mb-4">🚫</div>
                  <h3 className="font-medium text-gray-900 mb-2">Registration Not Available</h3>
                  <p className="text-gray-500">
                    {!isRegistrationOpen() 
                      ? 'Registration period has not started or has ended'
                      : 'Registration is not available at this time'
                    }
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}