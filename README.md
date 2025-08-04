# Real-Time Sports Tournament Management System

## 🏆 Overview
A comprehensive web application for managing sports tournaments with real-time notifications, user authentication, and role-based access control. Built with Next.js, TypeScript, Prisma, and Socket.IO.

## ✨ Features Implemented

### 🔐 Authentication System
- ✅ User registration with role selection (Athlete, Coach, Admin)
- ✅ Secure login with JWT tokens
- ✅ Password hashing with bcrypt
- ✅ Role-based access control

### 🏆 Tournament Management
- ✅ Event creation and management (Admin only)
- ✅ Event listing with detailed information
- ✅ Registration status tracking
- ✅ Schedule optimization and conflict detection

### 👥 User Roles & Permissions
- ✅ **Athletes**: Register for events, join teams, view schedules
- ✅ **Coaches**: Create teams, register teams for events, manage players
- ✅ **Administrators**: Create/manage tournaments, approve registrations

### 🔔 Real-Time Features
- ✅ WebSocket-based notifications
- ✅ Instant registration confirmations
- ✅ Live status updates
- ✅ Real-time communication between users

### 🏃‍♂️ Team Management
- ✅ Team creation by coaches
- ✅ Player roster management
- ✅ Team-based registrations
- ✅ Member tracking with positions and jersey numbers

## 🛠️ Technology Stack

### Frontend
- **Next.js 15** - React framework with SSR
- **TypeScript** - Type safety
- **Tailwind CSS** - Modern styling framework
- **Socket.IO Client** - Real-time communication

### Backend
- **Next.js API Routes** - RESTful APIs
- **Prisma ORM** - Database management
- **SQLite** - Database (easily switchable to PostgreSQL/MySQL)
- **Socket.IO** - WebSocket server
- **JWT** - Authentication tokens
- **bcryptjs** - Password hashing

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Environment Setup**
   The `.env` file is already configured with:
   ```
   DATABASE_URL="file:./dev.db"
   JWT_SECRET="your-jwt-secret-here-change-this-in-production"
   ```

3. **Database Setup** (Already completed)
   ```bash
   npm run db:generate
   npm run db:push
   ```

4. **Start Development Server**
   ```bash
   npm run dev
   ```

5. **Access Application**
   - Open http://localhost:3000
   - Register as different user types to test features

## 📊 Database Schema (3NF Compliant)

The database follows Third Normal Form principles with these main entities:

- **Users** - User accounts with roles (ATHLETE, COACH, ADMIN)
- **Events** - Tournament information with registration periods
- **Teams** - Team management linked to coaches
- **Registrations** - Event registrations with approval workflow
- **TeamMembers** - Many-to-many relationship between users and teams
- **Matches** - Match scheduling and results
- **Notifications** - Real-time notification system

## 🌐 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login

### Events
- `GET /api/events` - List all events
- `POST /api/events` - Create event (Admin only)
- `GET /api/events/[eventId]/coaches` - Get coaches for event

### Registrations
- `GET /api/registrations` - User's registrations
- `POST /api/registrations` - Register for event
- `PATCH /api/registrations` - Approve/reject registrations

### Teams
- `GET /api/teams` - List teams (role-based)
- `POST /api/teams` - Create team (Coach only)

### WebSocket Events
- `registration_created` - Real-time registration updates
- `registration_status_updated` - Approval/rejection updates
- `athlete_registration` - Athlete joining team notifications
- `notification` - General real-time notifications

## 👤 User Flow Examples

### For Athletes
1. Register account with "Athlete" role
2. Browse available tournaments
3. Select a coach's approved team to join
4. Register for events through the team
5. Receive real-time notifications about approvals

### For Coaches
1. Register account with "Coach" role
2. Create and manage teams
3. Register teams for tournaments
4. Approve athlete requests to join teams
5. Track team registrations and status

### For Administrators
1. Register account with "Admin" role
2. Create and manage tournaments with detailed settings
3. Approve/reject team and coach registrations
4. Monitor all system activity
5. Send real-time notifications to participants

## 🔐 Security Features
- JWT token authentication with 7-day expiration
- Password hashing with bcrypt (salt rounds: 12)
- Role-based authorization
- Input validation
- SQL injection prevention (Prisma ORM)
- Secure WebSocket authentication

## 📱 Real-Time Capabilities
- Instant notifications for registration confirmations
- Live registration status updates
- Real-time team member requests
- Live data synchronization across all clients
- Browser-based real-time messaging

## 🎯 Key Benefits
- **Real-time updates** eliminate need for page refreshes
- **Role-based access** ensures proper permissions
- **Automated notifications** keep users informed
- **Schedule optimization** prevents conflicts
- **Scalable architecture** supports growth
- **Professional interface** enhances user experience
- **3NF Database Design** ensures data integrity

## 🚀 Next Steps for Enhancement
- [ ] Tournament bracket generation
- [ ] Advanced match scheduling algorithms
- [ ] File upload for team rosters and photos
- [ ] Email notifications integration
- [ ] Mobile app version
- [ ] Payment integration for event fees
- [ ] Advanced analytics and reporting
- [ ] Multi-language support
- [ ] Tournament live streaming integration

## 📁 Project Structure
```
realtime-sports/
├── src/
│   ├── components/          # React components
│   │   ├── CreateEventModal.tsx
│   │   └── EventDetailsModal.tsx
│   ├── contexts/           # React contexts
│   │   ├── AuthContext.tsx
│   │   └── SocketContext.tsx
│   ├── lib/                # Utility libraries
│   │   ├── auth.ts
│   │   └── prisma.ts
│   ├── pages/              # Next.js pages
│   │   ├── api/            # API routes
│   │   ├── dashboard.tsx
│   │   ├── login.tsx
│   │   └── register.tsx
│   └── styles/
│       └── globals.css
├── prisma/
│   ├── schema.prisma       # Database schema
│   └── dev.db             # SQLite database
├── package.json
└── README.md
```

## 🔧 Development Commands
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run db:generate` - Generate Prisma client
- `npm run db:push` - Push schema to database
- `npm run db:studio` - Open Prisma Studio

## 🎉 Success!
Your Real-Time Sports Tournament Management System is now fully operational and ready for tournament management with real-time features!
