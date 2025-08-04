import { useState, useEffect } from 'react'

interface Event {
  id: string
  name: string
  description: string
  sport: string
  startDate: string
  endDate: string
  location: string
  registrationStartDate: string
  registrationEndDate: string
  maxCoaches: number | null
  maxTeamMembers: number | null
  maxTeams: number | null
  maxPlayers: number | null
}

interface CreateEventModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  token: string
  editEvent?: Event | null
}

export default function CreateEventModal({ isOpen, onClose, onSuccess, token, editEvent = null }: CreateEventModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    sport: '',
    startDate: '',
    endDate: '',
    timeSlot: '08:00',
    location: '',
    registrationStartDate: '',
    registrationEndDate: '',
    maxCoaches: '',
    maxTeamMembers: '',
    maxTeams: '',
    maxPlayers: ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [bookedSlots, setBookedSlots] = useState<string[]>([])
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({})

  // Time slots from 8:00 AM to 7:00 PM
  const timeSlots = [
    '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', 
    '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'
  ]

  // Populate form when editing
  useEffect(() => {
    if (editEvent && isOpen) {
      const startDate = new Date(editEvent.startDate)
      const endDate = editEvent.endDate ? new Date(editEvent.endDate) : null
      const regStartDate = new Date(editEvent.registrationStartDate)
      const regEndDate = new Date(editEvent.registrationEndDate)
      
      setFormData({
        name: editEvent.name,
        description: editEvent.description || '',
        sport: editEvent.sport,
        startDate: startDate.toISOString().split('T')[0],
        endDate: endDate ? endDate.toISOString().split('T')[0] : '',
        timeSlot: startDate.toTimeString().slice(0, 5),
        location: editEvent.location,
        registrationStartDate: regStartDate.toISOString().split('T')[0],
        registrationEndDate: regEndDate.toISOString().split('T')[0],
        maxCoaches: editEvent.maxCoaches?.toString() || '',
        maxTeamMembers: editEvent.maxTeamMembers?.toString() || '',
        maxTeams: editEvent.maxTeams?.toString() || '',
        maxPlayers: editEvent.maxPlayers?.toString() || ''
      })
    } else if (!editEvent && isOpen) {
      // Reset form for new event
      setFormData({
        name: '',
        description: '',
        sport: '',
        startDate: '',
        endDate: '',
        timeSlot: '08:00',
        location: '',
        registrationStartDate: '',
        registrationEndDate: '',
        maxCoaches: '',
        maxTeamMembers: '',
        maxTeams: '',
        maxPlayers: ''
      })
    }
  }, [editEvent, isOpen])

  // Check for existing time slot conflicts
  useEffect(() => {
    if (formData.startDate && formData.location) {
      checkTimeSlotConflicts()
    }
  }, [formData.startDate, formData.location])

  const checkTimeSlotConflicts = async () => {
    try {
      const response = await fetch(`/api/events/check-conflicts?date=${formData.startDate}&location=${encodeURIComponent(formData.location)}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      
      if (response.ok) {
        const conflicts = await response.json()
        setBookedSlots(conflicts.bookedSlots || [])
      }
    } catch (error) {
      console.error('Failed to check time slot conflicts:', error)
    }
  }

  const validateForm = () => {
    const errors: {[key: string]: string} = {}

    if (!formData.name.trim()) errors.name = 'Event name is required'
    if (!formData.sport.trim()) errors.sport = 'Sport is required'
    if (!formData.location.trim()) errors.location = 'Location is required'
    if (!formData.startDate) errors.startDate = 'Event date is required'
    if (!formData.registrationStartDate) errors.registrationStartDate = 'Registration start date is required'
    if (!formData.registrationEndDate) errors.registrationEndDate = 'Registration end date is required'

    // Date validation
    const today = new Date()
    const startDate = new Date(formData.startDate)
    const endDate = new Date(formData.endDate || formData.startDate)
    const regStartDate = new Date(formData.registrationStartDate)
    const regEndDate = new Date(formData.registrationEndDate)

    if (startDate < today) {
      errors.startDate = 'Event date cannot be in the past'
    }

    if (endDate < startDate) {
      errors.endDate = 'End date must be after start date'
    }

    if (regStartDate > startDate) {
      errors.registrationStartDate = 'Registration must start before the event'
    }

    if (regEndDate > startDate) {
      errors.registrationEndDate = 'Registration must end before the event'
    }

    if (regEndDate < regStartDate) {
      errors.registrationEndDate = 'Registration end date must be after start date'
    }

    // Check if selected time slot is booked
    if (bookedSlots.includes(formData.timeSlot)) {
      errors.timeSlot = 'This time slot is already booked for this location and date'
    }

    setValidationErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!validateForm()) {
      setError('Please correct the highlighted errors')
      return
    }

    setLoading(true)

    try {
      const url = editEvent ? `/api/events/${editEvent.id}` : '/api/events'
      const method = editEvent ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...formData,
          startDate: new Date(`${formData.startDate}T${formData.timeSlot}:00`).toISOString(),
          endDate: new Date(`${formData.endDate || formData.startDate}T${formData.timeSlot}:00`).toISOString(),
          registrationStartDate: new Date(`${formData.registrationStartDate}T00:00:00`).toISOString(),
          registrationEndDate: new Date(`${formData.registrationEndDate}T23:59:59`).toISOString(),
          maxCoaches: formData.maxCoaches ? parseInt(formData.maxCoaches) : null,
          maxTeamMembers: formData.maxTeamMembers ? parseInt(formData.maxTeamMembers) : null,
          maxTeams: formData.maxTeams ? parseInt(formData.maxTeams) : null,
          maxPlayers: formData.maxPlayers ? parseInt(formData.maxPlayers) : null
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || `Failed to ${editEvent ? 'update' : 'create'} event`)
      }

      onSuccess()
      onClose()
      // Reset form
      setFormData({
        name: '',
        description: '',
        sport: '',
        startDate: '',
        endDate: '',
        timeSlot: '08:00',
        location: '',
        registrationStartDate: '',
        registrationEndDate: '',
        maxCoaches: '',
        maxTeamMembers: '',
        maxTeams: '',
        maxPlayers: ''
      })
      setValidationErrors({})
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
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

  // Get today's date for min date validation (disable past dates)
  const today = new Date().toISOString().split('T')[0]

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-4xl w-full max-h-90vh overflow-y-auto shadow-2xl">
        <div className="p-8">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h2 className="text-3xl font-bold text-gray-900">
                {editEvent ? 'Edit Tournament' : 'Create New Tournament'}
              </h2>
              <p className="text-gray-600 mt-2">
                {editEvent ? 'Update tournament details and configuration' : 'Set up a new sports tournament with detailed configuration'}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-3xl font-light"
            >
              ×
            </button>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 p-4 mb-6">
              <div className="text-sm text-red-700 font-medium">{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Basic Tournament Information */}
            <div className="bg-gray-50 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Tournament Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tournament Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black ${
                      validationErrors.name ? 'border-red-500 bg-red-50' : 'border-gray-300'
                    }`}
                    placeholder="e.g., Summer Basketball Championship 2025"
                  />
                  {validationErrors.name && (
                    <p className="text-red-600 text-sm mt-1">{validationErrors.name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Sport *
                  </label>
                  <input
                    type="text"
                    name="sport"
                    required
                    value={formData.sport}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black ${
                      validationErrors.sport ? 'border-red-500 bg-red-50' : 'border-gray-300'
                    }`}
                    placeholder="e.g., Basketball, Football, Tennis"
                  />
                  {validationErrors.sport && (
                    <p className="text-red-600 text-sm mt-1">{validationErrors.sport}</p>
                  )}
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tournament Description
                  </label>
                  <textarea
                    name="description"
                    rows={4}
                    value={formData.description}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black"
                    placeholder="Describe the tournament rules, eligibility requirements, prizes, and any special conditions..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Location *
                  </label>
                  <input
                    type="text"
                    name="location"
                    required
                    value={formData.location}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black ${
                      validationErrors.location ? 'border-red-500 bg-red-50' : 'border-gray-300'
                    }`}
                    placeholder="e.g., City Sports Complex, Arena Name"
                  />
                  {validationErrors.location && (
                    <p className="text-red-600 text-sm mt-1">{validationErrors.location}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Tournament Schedule */}
            <div className="bg-blue-50 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Tournament Schedule</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tournament Date *
                  </label>
                  <input
                    type="date"
                    name="startDate"
                    required
                    min={today}
                    value={formData.startDate}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black ${
                      validationErrors.startDate ? 'border-red-500 bg-red-50' : 'border-gray-300'
                    }`}
                  />
                  {validationErrors.startDate && (
                    <p className="text-red-600 text-sm mt-1">{validationErrors.startDate}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    End Date (if multi-day)
                  </label>
                  <input
                    type="date"
                    name="endDate"
                    min={formData.startDate || today}
                    value={formData.endDate}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black ${
                      validationErrors.endDate ? 'border-red-500 bg-red-50' : 'border-gray-300'
                    }`}
                  />
                  {validationErrors.endDate && (
                    <p className="text-red-600 text-sm mt-1">{validationErrors.endDate}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Time Slot *
                  </label>
                  <select
                    name="timeSlot"
                    required
                    value={formData.timeSlot}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black ${
                      validationErrors.timeSlot ? 'border-red-500 bg-red-50' : 'border-gray-300'
                    }`}
                  >
                    {timeSlots.map(time => (
                      <option 
                        key={time} 
                        value={time}
                        disabled={bookedSlots.includes(time)}
                        className={bookedSlots.includes(time) ? 'text-red-500' : ''}
                      >
                        {time} {bookedSlots.includes(time) ? '(Booked - Conflict!)' : ''}
                      </option>
                    ))}
                  </select>
                  {validationErrors.timeSlot && (
                    <p className="text-red-600 text-sm mt-1">{validationErrors.timeSlot}</p>
                  )}
                  {bookedSlots.length > 0 && (
                    <p className="text-amber-600 text-sm mt-1">
                      ⚠️ Some time slots are already booked for this date and location
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Registration Period */}
            <div className="bg-green-50 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Registration Period</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Registration Opens *
                  </label>
                  <input
                    type="date"
                    name="registrationStartDate"
                    required
                    max={formData.startDate}
                    value={formData.registrationStartDate}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black ${
                      validationErrors.registrationStartDate ? 'border-red-500 bg-red-50' : 'border-gray-300'
                    }`}
                  />
                  {validationErrors.registrationStartDate && (
                    <p className="text-red-600 text-sm mt-1">{validationErrors.registrationStartDate}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Registration Closes *
                  </label>
                  <input
                    type="date"
                    name="registrationEndDate"
                    required
                    min={formData.registrationStartDate}
                    max={formData.startDate}
                    value={formData.registrationEndDate}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black ${
                      validationErrors.registrationEndDate ? 'border-red-500 bg-red-50' : 'border-gray-300'
                    }`}
                  />
                  {validationErrors.registrationEndDate && (
                    <p className="text-red-600 text-sm mt-1">{validationErrors.registrationEndDate}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Participation Limits */}
            <div className="bg-purple-50 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Participation Limits (Optional)</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Max Coaches
                  </label>
                  <input
                    type="number"
                    name="maxCoaches"
                    min="1"
                    value={formData.maxCoaches}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black"
                    placeholder="No limit"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Max Team Members
                  </label>
                  <input
                    type="number"
                    name="maxTeamMembers"
                    min="1"
                    value={formData.maxTeamMembers}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black"
                    placeholder="No limit"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Max Teams
                  </label>
                  <input
                    type="number"
                    name="maxTeams"
                    min="1"
                    value={formData.maxTeams}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black"
                    placeholder="No limit"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Max Players
                  </label>
                  <input
                    type="number"
                    name="maxPlayers"
                    min="1"
                    value={formData.maxPlayers}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-black"
                    placeholder="No limit"
                  />
                </div>
              </div>
            </div>

            {/* Form Actions */}
            <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-8 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 font-medium shadow-lg transition-all duration-200 transform hover:scale-105"
              >
                {loading ? (
                  <>
                    <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></span>
                    {editEvent ? 'Updating Tournament...' : 'Creating Tournament...'}
                  </>
                ) : (
                  editEvent ? 'Update Tournament' : 'Create Tournament'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}