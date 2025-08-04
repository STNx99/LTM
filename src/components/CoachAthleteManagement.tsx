import { useState } from 'react'

interface Registration {
  id: string
  status: string
  eventId: string
  createdAt: string
  event: {
    id: string
    name: string
    description: string
    sport: string
    startDate: string
    location: string
  }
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

interface CoachAthleteManagementProps {
  registrations: Registration[]
  onApprove: (registrationId: string, status: 'APPROVED' | 'REJECTED') => Promise<void>
}

export default function CoachAthleteManagement({ registrations, onApprove }: CoachAthleteManagementProps) {
  const [loadingActions, setLoadingActions] = useState<{[key: string]: boolean}>({})
  const [selectedRegistration, setSelectedRegistration] = useState<Registration | null>(null)

  // Filter for athlete registrations (registrations with user but associated with coach's team)
  const athleteRegistrations = registrations.filter(reg => 
    reg.user && reg.team && reg.user.role === 'ATHLETE'
  )

  const pendingAthleteRegistrations = athleteRegistrations.filter(reg => reg.status === 'PENDING')
  const approvedAthleteRegistrations = athleteRegistrations.filter(reg => reg.status === 'APPROVED')
  const rejectedAthleteRegistrations = athleteRegistrations.filter(reg => reg.status === 'REJECTED')

  // Group registrations by team/event
  const registrationsByTeam = athleteRegistrations.reduce((acc, reg) => {
    const key = `${reg.team?.name}-${reg.event.name}`
    if (!acc[key]) {
      acc[key] = {
        teamName: reg.team?.name || 'Unknown Team',
        eventName: reg.event.name,
        event: reg.event,
        registrations: []
      }
    }
    acc[key].registrations.push(reg)
    return acc
  }, {} as {[key: string]: any})

  const handleApproval = async (registrationId: string, status: 'APPROVED' | 'REJECTED') => {
    setLoadingActions(prev => ({ ...prev, [registrationId]: true }))
    try {
      await onApprove(registrationId, status)
    } finally {
      setLoadingActions(prev => ({ ...prev, [registrationId]: false }))
    }
  }

  const getStatusBadge = (status: string) => {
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

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Athlete Management</h2>
        <p className="text-gray-600 mt-2">
          Manage athlete registration requests for your teams and approve or decline applications
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <span className="text-2xl">⏳</span>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-yellow-800">Pending Approval</p>
              <p className="text-2xl font-bold text-yellow-900">{pendingAthleteRegistrations.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <span className="text-2xl">✅</span>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-green-800">Approved Athletes</p>
              <p className="text-2xl font-bold text-green-900">{approvedAthleteRegistrations.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <span className="text-2xl">❌</span>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-red-800">Rejected</p>
              <p className="text-2xl font-bold text-red-900">{rejectedAthleteRegistrations.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <span className="text-2xl">👥</span>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-blue-800">Total Athletes</p>
              <p className="text-2xl font-bold text-blue-900">{athleteRegistrations.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Pending Athlete Approvals */}
      {pendingAthleteRegistrations.length > 0 && (
        <div className="bg-white rounded-lg shadow-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <span className="mr-2">⏳</span>
              Athletes Awaiting Your Approval ({pendingAthleteRegistrations.length})
            </h3>
            <p className="text-sm text-gray-600">Review athlete applications and decide who joins your teams</p>
          </div>
          
          <div className="divide-y divide-gray-200">
            {pendingAthleteRegistrations.map((registration) => (
              <div key={registration.id} className="p-6 hover:bg-gray-50 transition-colors">
                <div className="flex justify-between items-start">
                  <div className="flex-1 space-y-4">
                    {/* Athlete Information */}
                    <div className="flex items-start space-x-4">
                      <div className="flex-shrink-0 w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                        <span className="text-blue-600 font-bold text-lg">
                          {registration.user?.firstName?.charAt(0)}{registration.user?.lastName?.charAt(0)}
                        </span>
                      </div>
                      <div className="flex-1">
                        <h4 className="text-lg font-semibold text-gray-900">
                          {registration.user?.firstName} {registration.user?.lastName}
                        </h4>
                        <p className="text-gray-600">{registration.user?.email}</p>
                        <p className="text-sm text-gray-500">
                          Applied {new Date(registration.createdAt).toLocaleDateString()} at{' '}
                          {new Date(registration.createdAt).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>

                    {/* Team and Event Information */}
                    <div className="bg-gray-50 rounded-lg p-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <h5 className="font-medium text-gray-700 mb-2">Team Information</h5>
                          <div className="space-y-1 text-sm">
                            <p><span className="font-medium">Team:</span> {registration.team?.name}</p>
                            <p><span className="font-medium">Role:</span> Team Member</p>
                          </div>
                        </div>
                        <div>
                          <h5 className="font-medium text-gray-700 mb-2">Tournament Details</h5>
                          <div className="space-y-1 text-sm">
                            <p><span className="font-medium">Event:</span> {registration.event.name}</p>
                            <p><span className="font-medium">Sport:</span> {registration.event.sport}</p>
                            <p><span className="font-medium">Date:</span> {new Date(registration.event.startDate).toLocaleDateString()}</p>
                            <p><span className="font-medium">Location:</span> {registration.event.location}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Player Details */}
                    {registration.team?.members && (
                      <div className="bg-blue-50 rounded-lg p-4">
                        <h5 className="font-medium text-blue-900 mb-2">Player Information</h5>
                        {registration.team.members.map((member, index) => 
                          member.player.email === registration.user?.email ? (
                            <div key={index} className="text-sm text-blue-800 space-y-1">
                              <p><span className="font-medium">Position:</span> {member.position || 'Not specified'}</p>
                              <p><span className="font-medium">Jersey Number:</span> {member.jerseyNumber || 'Not specified'}</p>
                            </div>
                          ) : null
                        )}
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex-shrink-0 ml-6">
                    <div className="flex flex-col space-y-3">
                      <button
                        onClick={() => handleApproval(registration.id, 'APPROVED')}
                        disabled={loadingActions[registration.id]}
                        className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 font-medium transition-colors flex items-center"
                      >
                        {loadingActions[registration.id] ? (
                          <>
                            <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></span>
                            Approving...
                          </>
                        ) : (
                          <>
                            <span className="mr-2">✅</span>
                            Accept to Team
                          </>
                        )}
                      </button>
                      
                      <button
                        onClick={() => handleApproval(registration.id, 'REJECTED')}
                        disabled={loadingActions[registration.id]}
                        className="bg-red-600 text-white px-6 py-2 rounded-lg hover:bg-red-700 disabled:opacity-50 font-medium transition-colors flex items-center"
                      >
                        {loadingActions[registration.id] ? (
                          <>
                            <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></span>
                            Declining...
                          </>
                        ) : (
                          <>
                            <span className="mr-2">❌</span>
                            Decline
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => setSelectedRegistration(registration)}
                        className="bg-gray-100 text-gray-700 px-6 py-2 rounded-lg hover:bg-gray-200 font-medium transition-colors"
                      >
                        View Profile
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Teams Overview */}
      <div className="bg-white rounded-lg shadow-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Your Teams & Athletes</h3>
          <p className="text-sm text-gray-600">Overview of all your teams and their registered athletes</p>
        </div>

        {Object.keys(registrationsByTeam).length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-400 text-6xl mb-4">👥</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No athlete registrations yet</h3>
            <p className="text-gray-500">Athletes will appear here when they request to join your teams</p>
          </div>
        ) : (
          <div className="space-y-6 p-6">
            {Object.entries(registrationsByTeam).map(([key, teamData]) => (
              <div key={key} className="border border-gray-200 rounded-lg">
                <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
                  <div className="flex justify-between items-center">
                    <div>
                      <h4 className="font-semibold text-gray-900">{teamData.teamName}</h4>
                      <p className="text-sm text-gray-600">{teamData.eventName} • {teamData.event.sport}</p>
                    </div>
                    <div className="text-sm text-gray-500">
                      {teamData.registrations.length} athlete{teamData.registrations.length !== 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
                
                <div className="p-4">
                  <div className="grid gap-3">
                    {teamData.registrations.map((registration: Registration) => (
                      <div key={registration.id} className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-3">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                            <span className="text-blue-600 font-medium text-sm">
                              {registration.user?.firstName?.charAt(0)}{registration.user?.lastName?.charAt(0)}
                            </span>
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">
                              {registration.user?.firstName} {registration.user?.lastName}
                            </p>
                            <p className="text-sm text-gray-500">{registration.user?.email}</p>
                          </div>
                        </div>
                        
                        <div className="flex items-center space-x-3">
                          <span className={getStatusBadge(registration.status)}>
                            {registration.status}
                          </span>
                          
                          {registration.status === 'PENDING' && (
                            <div className="flex space-x-2">
                              <button
                                onClick={() => handleApproval(registration.id, 'APPROVED')}
                                disabled={loadingActions[registration.id]}
                                className="text-green-600 hover:text-green-800 disabled:opacity-50 text-sm font-medium"
                              >
                                Accept
                              </button>
                              <button
                                onClick={() => handleApproval(registration.id, 'REJECTED')}
                                disabled={loadingActions[registration.id]}
                                className="text-red-600 hover:text-red-800 disabled:opacity-50 text-sm font-medium"
                              >
                                Decline
                              </button>
                            </div>
                          )}
                          
                          <button
                            onClick={() => setSelectedRegistration(registration)}
                            className="text-indigo-600 hover:text-indigo-800 text-sm font-medium"
                          >
                            View
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Athlete Detail Modal */}
      {selectedRegistration && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-90vh overflow-y-auto shadow-2xl">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-gray-900">Athlete Profile</h3>
                <button
                  onClick={() => setSelectedRegistration(null)}
                  className="text-gray-400 hover:text-gray-600 text-2xl"
                >
                  ×
                </button>
              </div>

              <div className="space-y-6">
                {/* Athlete Details */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="font-semibold text-gray-900 mb-3">Athlete Information</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm text-black">
                    <div>
                      <span className="font-medium">Name:</span>
                      <p>{selectedRegistration.user?.firstName} {selectedRegistration.user?.lastName}</p>
                    </div>
                    <div>
                      <span className="font-medium">Email:</span>
                      <p>{selectedRegistration.user?.email}</p>
                    </div>
                  </div>
                </div>

                {/* Player Information */}
                {selectedRegistration.team?.members && (
                  <div className="bg-blue-50 rounded-lg p-4">
                    <h4 className="font-semibold text-gray-900 mb-3">Player Details</h4>
                    {selectedRegistration.team.members.map((member, index) => 
                      member.player.email === selectedRegistration.user?.email ? (
                        <div key={index} className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <span className="font-medium">Position:</span>
                            <p>{member.position || 'Not specified'}</p>
                          </div>
                          <div>
                            <span className="font-medium">Jersey Number:</span>
                            <p>{member.jerseyNumber || 'Not specified'}</p>
                          </div>
                        </div>
                      ) : null
                    )}
                  </div>
                )}

                {/* Team and Event Details */}
                <div className="bg-green-50 rounded-lg p-4">
                  <h4 className="font-semibold text-gray-900 mb-3">Registration Details</h4>
                  <div className="space-y-2 text-sm text-black">
                    <div><span className="font-medium">Team:</span> {selectedRegistration.team?.name}</div>
                    <div><span className="font-medium">Tournament:</span> {selectedRegistration.event.name}</div>
                    <div><span className="font-medium">Sport:</span> {selectedRegistration.event.sport}</div>
                    <div><span className="font-medium">Date:</span> {new Date(selectedRegistration.event.startDate).toLocaleDateString()}</div>
                    <div><span className="font-medium">Location:</span> {selectedRegistration.event.location}</div>
                  </div>
                </div>

                {/* Registration Status */}
                <div className="flex justify-between items-center">
                  <div>
                    <span className="font-medium">Status:</span>
                    <span className={`ml-2 ${getStatusBadge(selectedRegistration.status)}`}>
                      {selectedRegistration.status}
                    </span>
                  </div>
                  <div className="text-sm text-gray-500">
                    Applied: {new Date(selectedRegistration.createdAt).toLocaleString()}
                  </div>
                </div>

                {/* Action Buttons */}
                {selectedRegistration.status === 'PENDING' && (
                  <div className="flex space-x-4 pt-4 border-t">
                    <button
                      onClick={() => {
                        handleApproval(selectedRegistration.id, 'APPROVED')
                        setSelectedRegistration(null)
                      }}
                      className="flex-1 bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 font-medium"
                    >
                      Accept to Team
                    </button>
                    <button
                      onClick={() => {
                        handleApproval(selectedRegistration.id, 'REJECTED')
                        setSelectedRegistration(null)
                      }}
                      className="flex-1 bg-red-600 text-white py-2 px-4 rounded-lg hover:bg-red-700 font-medium"
                    >
                      Decline Application
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}