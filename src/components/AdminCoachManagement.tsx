import { useState } from 'react'

interface Registration {
  [x: string]: any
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
  team?: {
    name: string
    coach?: {
      firstName: string
      lastName: string
      email: string
    }
    expectedMembers?: number
  }
}

interface AdminCoachManagementProps {
  registrations: Registration[]
  onApprove: (registrationId: string, status: 'APPROVED' | 'REJECTED') => Promise<void>
  onRemoveCoach?: (registrationId: string) => Promise<void>
}

export default function AdminCoachManagement({ registrations, onApprove, onRemoveCoach }: AdminCoachManagementProps) {
  const [loadingActions, setLoadingActions] = useState<{[key: string]: boolean}>({})
  const [selectedRegistration, setSelectedRegistration] = useState<Registration | null>(null)
  const [showRemoveModal, setShowRemoveModal] = useState(false)
  const [registrationToRemove, setRegistrationToRemove] = useState<Registration | null>(null)

  // Filter for coach registrations (team registrations without individual user)
  const coachRegistrations = registrations.filter(reg => 
    reg.team && reg.team.coach && !reg.user
  )

  const pendingCoachRegistrations = coachRegistrations.filter(reg => reg.status === 'PENDING')
  const approvedCoachRegistrations = coachRegistrations.filter(reg => reg.status === 'APPROVED')
  const rejectedCoachRegistrations = coachRegistrations.filter(reg => reg.status === 'REJECTED')

  const handleApproval = async (registrationId: string, status: 'APPROVED' | 'REJECTED') => {
    setLoadingActions(prev => ({ ...prev, [registrationId]: true }))
    try {
      await onApprove(registrationId, status)
    } finally {
      setLoadingActions(prev => ({ ...prev, [registrationId]: false }))
    }
  }

  const handleRemoveCoach = async () => {
    if (!registrationToRemove || !onRemoveCoach) return
    
    setLoadingActions(prev => ({ ...prev, [registrationToRemove.id]: true }))
    try {
      await onRemoveCoach(registrationToRemove.id)
      setShowRemoveModal(false)
      setRegistrationToRemove(null)
    } finally {
      setLoadingActions(prev => ({ ...prev, [registrationToRemove.id]: false }))
    }
  }

  const openRemoveModal = (registration: Registration) => {
    setRegistrationToRemove(registration)
    setShowRemoveModal(true)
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
        <h2 className="text-2xl font-bold text-gray-900">Coach Management</h2>
        <p className="text-gray-600 mt-2">
          Manage coach registrations, view team details, and approve or decline applications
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
              <p className="text-2xl font-bold text-yellow-900">{pendingCoachRegistrations.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <span className="text-2xl">✅</span>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-green-800">Approved</p>
              <p className="text-2xl font-bold text-green-900">{approvedCoachRegistrations.length}</p>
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
              <p className="text-2xl font-bold text-red-900">{rejectedCoachRegistrations.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <span className="text-2xl">📊</span>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-blue-800">Total Coaches</p>
              <p className="text-2xl font-bold text-blue-900">{coachRegistrations.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Pending Approvals Section */}
      {pendingCoachRegistrations.length > 0 && (
        <div className="bg-white rounded-lg shadow-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <span className="mr-2">⏳</span>
              Coaches Awaiting Approval ({pendingCoachRegistrations.length})
            </h3>
            <p className="text-sm text-gray-600">Review and approve coach registrations to allow athlete sign-ups</p>
          </div>
          
          <div className="divide-y divide-gray-200">
            {pendingCoachRegistrations.map((registration) => (
              <div key={registration.id} className="p-6 hover:bg-gray-50 transition-colors">
                <div className="flex justify-between items-start">
                  <div className="flex-1 space-y-4">
                    {/* Coach Information */}
                    <div className="flex items-start space-x-4">
                      <div className="flex-shrink-0 w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center">
                        <span className="text-indigo-600 font-bold text-lg">
                          {registration.team?.coach?.firstName?.charAt(0)}{registration.team?.coach?.lastName?.charAt(0)}
                        </span>
                      </div>
                      <div className="flex-1">
                        <h4 className="text-lg font-semibold text-gray-900">
                          {registration.team?.coach?.firstName} {registration.team?.coach?.lastName}
                        </h4>
                        <p className="text-gray-600">{registration.team?.coach?.email}</p>
                        <p className="text-sm text-gray-500">
                          Registered {new Date(registration.createdAt).toLocaleDateString()} at{' '}
                          {new Date(registration.createdAt).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>

                    {/* Team and Event Information */}
                    <div className="bg-gray-50 rounded-lg p-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <h5 className="font-medium text-gray-700 mb-2">Team Details</h5>
                          <div className="space-y-1 text-sm">
                            <p><span className="font-medium">Team Name:</span> {registration.team?.name}</p>
                            <p><span className="font-medium">Expected Members:</span> {registration.team?.expectedMembers || 'Not specified'}</p>
                          </div>
                        </div>
                        <div>
                          <h5 className="font-medium text-gray-700 mb-2">Event Details</h5>
                          <div className="space-y-1 text-sm">
                            <p><span className="font-medium">Tournament:</span> {registration.event.name}</p>
                            <p><span className="font-medium">Sport:</span> {registration.event.sport}</p>
                            <p><span className="font-medium">Date:</span> {new Date(registration.event.startDate).toLocaleDateString()}</p>
                            <p><span className="font-medium">Location:</span> {registration.event.location}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Event Description */}
                    {registration.event.description && (
                      <div className="bg-blue-50 rounded-lg p-4">
                        <h5 className="font-medium text-blue-900 mb-2">Tournament Description</h5>
                        <p className="text-sm text-blue-800">{registration.event.description}</p>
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
                            Approve Coach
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
                            Rejecting...
                          </>
                        ) : (
                          <>
                            <span className="mr-2">❌</span>
                            Reject
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => setSelectedRegistration(registration)}
                        className="bg-gray-100 text-gray-700 px-6 py-2 rounded-lg hover:bg-gray-200 font-medium transition-colors"
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All Coach Registrations */}
      <div className="bg-white rounded-lg shadow-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">All Coach Registrations</h3>
          <p className="text-sm text-gray-600">Complete list of all coach registrations and their status</p>
        </div>

        {coachRegistrations.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-400 text-6xl mb-4">👥</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No coach registrations yet</h3>
            <p className="text-gray-500">Coaches will appear here when they register for tournaments</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Coach
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Team
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Event
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Registered
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {coachRegistrations.map((registration) => (
                  <tr key={registration.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-8 w-8 bg-indigo-100 rounded-full flex items-center justify-center">
                          <span className="text-indigo-600 font-medium text-sm">
                            {registration.team?.coach?.firstName?.charAt(0)}{registration.team?.coach?.lastName?.charAt(0)}
                          </span>
                        </div>
                        <div className="ml-3">
                          <div className="text-sm font-medium text-gray-900">
                            {registration.team?.coach?.firstName} {registration.team?.coach?.lastName}
                          </div>
                          <div className="text-sm text-gray-500">{registration.team?.coach?.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{registration.team?.name}</div>
                      <div className="text-sm text-gray-500">
                        Expected: {registration.team?.expectedMembers || 'N/A'} members
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{registration.event.name}</div>
                      <div className="text-sm text-gray-500">{registration.event.sport}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={getStatusBadge(registration.status)}>
                        {registration.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(registration.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                      {registration.status === 'PENDING' && (
                        <>
                          <button
                            onClick={() => handleApproval(registration.id, 'APPROVED')}
                            disabled={loadingActions[registration.id]}
                            className="text-green-600 hover:text-green-900 disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleApproval(registration.id, 'REJECTED')}
                            disabled={loadingActions[registration.id]}
                            className="text-red-600 hover:text-red-900 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => setSelectedRegistration(registration)}
                        className="text-indigo-600 hover:text-indigo-900"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedRegistration && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-90vh overflow-y-auto shadow-2xl">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-gray-900">Registration Details</h3>
                <button
                  onClick={() => setSelectedRegistration(null)}
                  className="text-black hover:text-gray-600 text-2xl"
                >
                  ×
                </button>
              </div>

              <div className="space-y-6">
                {/* Coach Details */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="font-semibold text-gray-900 mb-3">Coach Information</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm text-black">
                    <div>
                      <span className="font-medium">Name:</span>
                      <p>{selectedRegistration.team?.coach?.firstName} {selectedRegistration.team?.coach?.lastName}</p>
                    </div>
                    <div>
                      <span className="font-medium">Email:</span>
                      <p>{selectedRegistration.team?.coach?.email}</p>
                    </div>
                  </div>
                </div>

                {/* Team Details */}
                <div className="bg-blue-50 rounded-lg p-4">
                  <h4 className="font-semibold text-gray-900 mb-3">Team Information</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm text-black">
                    <div>
                      <span className="font-medium text-black">Team Name:</span>
                      <p>{selectedRegistration.team?.name}</p>
                    </div>
                    <div>
                      <span className="font-medium">Expected Members:</span>
                      <p>{selectedRegistration.team?.expectedMembers || 'Not specified'}</p>
                    </div>
                  </div>
                </div>

                {/* Event Details */}
                <div className="bg-green-50 rounded-lg p-4">
                  <h4 className="font-semibold text-gray-900 mb-3">Tournament Information</h4>
                  <div className="space-y-2 text-sm text-black">
                    <div><span className="font-medium">Name:</span> {selectedRegistration.event.name}</div>
                    <div><span className="font-medium">Sport:</span> {selectedRegistration.event.sport}</div>
                    <div><span className="font-medium">Date:</span> {new Date(selectedRegistration.event.startDate).toLocaleDateString()}</div>
                    <div><span className="font-medium">Location:</span> {selectedRegistration.event.location}</div>
                    {selectedRegistration.event.description && (
                      <div><span className="font-medium">Description:</span> {selectedRegistration.event.description}</div>
                    )}
                  </div>
                </div>

                {/* Registration Status */}
                <div className="flex justify-between items-center">
                  <div>
                    <span className="font-medium text-black">Status:</span>
                    <span className={`ml-2 ${getStatusBadge(selectedRegistration.status)}`}>
                      {selectedRegistration.status}
                    </span>
                  </div>
                  <div className="text-sm text-gray-500">
                    Registered: {new Date(selectedRegistration.createdAt).toLocaleString()}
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
                      Approve Coach
                    </button>
                    <button
                      onClick={() => {
                        handleApproval(selectedRegistration.id, 'REJECTED')
                        setSelectedRegistration(null)
                      }}
                      className="flex-1 bg-red-600 text-white py-2 px-4 rounded-lg hover:bg-red-700 font-medium"
                    >
                      Reject Registration
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Remove Coach Confirmation Modal */}
      {showRemoveModal && registrationToRemove && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-lg">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Confirm Remove Coach</h3>
            <p className="text-sm text-gray-700 mb-6">
              Are you sure you want to remove coach <span className="font-medium">{registrationToRemove.team?.coach?.firstName || 'Unknown'} {registrationToRemove.team?.coach?.lastName || 'Coach'}</span> from the tournament?
            </p>
            
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowRemoveModal(false)}
                className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleRemoveCoach}
                disabled={loadingActions[registrationToRemove.id]}
                className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center"
              >
                {loadingActions[registrationToRemove.id] ? (
                  <>
                    <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></span>
                    Removing...
                  </>
                ) : (
                  <>
                    <span className="mr-2">❌</span>
                    Remove Coach
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}