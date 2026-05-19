# Maths Test Admin Panel

A complete admin panel for managing an online maths test platform built with React, Vite, Tailwind CSS, Firebase Authentication, and Firestore Database.

## Features

### PART 1 - Core Features
- **Admin Authentication**: Secure login with Firebase Authentication
- **Protected Routes**: Route protection for authenticated users only
- **Admin Role System**: Role-based access control with Firestore verification
- **Dashboard**: Statistics overview with Total Questions, Tests, and Students
- **Add Questions**: Form to add new maths questions with multiple choice options
- **Manage Questions**: View, search, filter, edit, and delete questions
- **Bulk Question Operations**: Import/Export JSON questions, bulk delete
- **Responsive Design**: Mobile-friendly layout with collapsible sidebar
- **Modern UI**: Clean interface built with Tailwind CSS

### PART 2 - Advanced Features
- **Test Creation**: Create tests by selecting questions from the database
- **Test Management**: View, edit, delete tests with difficulty filtering
- **Student Management**: Manage student accounts, view scores, ban/unban users
- **Payment Management**: Track payment history, revenue summaries, subscription types
- **Analytics Dashboard**: Visual charts for student growth, revenue, test attempts
- **Reusable Components**: Modular components for consistent UI
- **Services Layer**: Centralized Firebase service functions
- **Firestore Security Rules**: Comprehensive security rules for data protection

## Tech Stack

- **React 18** - UI library
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Styling framework
- **React Router DOM** - Client-side routing
- **Firebase Authentication** - User authentication
- **Firestore Database** - NoSQL database
- **Chart.js** - Analytics charts
- **Context API** - State management

## Project Structure

```
src/
├── admin/
│    ├── pages/
│    │    ├── AdminLogin.jsx
│    │    ├── Dashboard.jsx
│    │    ├── AddQuestion.jsx
│    │    ├── ManageQuestions.jsx
│    │    ├── CreateTest.jsx
│    │    ├── ManageTests.jsx
│    │    ├── Students.jsx
│    │    ├── Payments.jsx
│    │    └── Analytics.jsx
│    ├── components/
│    │    ├── DashboardCard.jsx
│    │    ├── Table.jsx
│    │    ├── SearchBar.jsx
│    │    ├── ConfirmModal.jsx
│    │    ├── Loader.jsx
│    │    └── ToastNotification.jsx
│    ├── layouts/
│    │    └── AdminLayout.jsx
│    └── services/
│         ├── questionService.js
│         ├── testService.js
│         ├── userService.js
│         └── paymentService.js
├── firebase/
│    └── config.js
├── routes/
│    ├── ProtectedRoute.jsx
│    └── index.jsx
├── context/
│    └── AuthContext.jsx
├── hooks/
├── utils/
├── App.jsx
└── index.css
```

## Setup Instructions

### 1. Firebase Configuration

Before running the application, you need to set up a Firebase project:

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or select an existing one
3. Enable **Authentication**:
   - Go to Authentication > Sign-in method
   - Enable Email/Password sign-in
4. Enable **Firestore Database**:
   - Go to Firestore Database
   - Create a database
   - Choose production mode (or test mode for development)
5. Get your Firebase configuration:
   - Go to Project Settings
   - Scroll down to "Your apps"
   - Select Web app
   - Copy the configuration object

### 2. Update Firebase Config

Replace the placeholder values in `src/firebase/config.js` with your actual Firebase credentials:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

### 3. Install Dependencies

Dependencies are already installed. If you need to reinstall:

```bash
npm install
```

### 4. Run the Development Server

```bash
npm run dev
```

The application will be available at `http://localhost:5173`

### 5. Create Admin User

1. Go to Firebase Console > Authentication
2. Click "Add user"
3. Enter email and password for the admin
4. Create a user document in Firestore with role 'admin':
   - Collection: `users`
   - Document ID: User's UID
   - Fields: `{ role: 'admin', name: 'Admin Name', email: 'admin@example.com' }`
5. Use these credentials to log in to the admin panel

## Firestore Database Structure

### Collection: `questions`

Each document contains:

```javascript
{
  question: "12 × 5 = ?",
  options: ["50", "60", "65", "70"],
  answer: "60",
  difficulty: "easy",  // easy, medium, hard
  topic: "multiplication",
  marks: 1,
  createdAt: timestamp
}
```

### Collection: `tests`

Each document contains:

```javascript
{
  testName: "Algebra Final Exam",
  duration: 60,  // in minutes
  difficulty: "medium",  // easy, medium, hard
  questionIds: ["questionId1", "questionId2", ...],
  totalMarks: 50,
  totalQuestions: 10,
  createdAt: timestamp
}
```

### Collection: `users`

Each document contains:

```javascript
{
  uid: "user_uid",
  name: "Student Name",
  email: "student@example.com",
  role: "student",  // admin or student
  subscription: "active",  // active, inactive
  subscriptionEnd: timestamp,
  totalScore: 450,
  testsAttempted: 5,
  isBanned: false,
  createdAt: timestamp
}
```

### Collection: `payments`

Each document contains:

```javascript
{
  userId: "user_uid",
  amount: 29.99,
  paymentStatus: "Success",  // Success, Pending, Failed
  subscriptionType: "Monthly",  // Monthly, Quarterly, Yearly
  paymentDate: timestamp
}
```

## Usage

### Login

1. Navigate to `/admin/login`
2. Enter your admin email and password
3. Click "Sign In"

### Dashboard

- View statistics: Total Questions, Total Tests, Total Students
- Quick access to Add Question and Manage Questions

### Add Question

1. Navigate to "Add Question" from sidebar
2. Fill in the form:
   - Question text
   - Four options (A, B, C, D)
   - Correct answer (must match one of the options)
   - Topic (e.g., multiplication, algebra)
   - Difficulty (easy, medium, hard)
   - Marks (1-10)
3. Click "Add Question"

### Manage Questions

1. Navigate to "Manage Questions" from sidebar
2. View all questions in a table
3. Search by question text or topic
4. Filter by difficulty level
5. Edit questions by clicking the edit icon
6. Delete questions with confirmation dialog
7. Export questions to JSON file
8. Import questions from JSON file

### Create Test

1. Navigate to "Create Test" from sidebar
2. Enter test name, duration, and difficulty
3. Search and select questions from the database
4. View selected questions and total marks
5. Click "Save Test" to create the test

### Manage Tests

1. Navigate to "Manage Tests" from sidebar
2. View all tests in a table
3. Search by test name
4. Filter by difficulty level
5. View total questions and marks for each test
6. Edit or delete tests with confirmation

### Students

1. Navigate to "Students" from sidebar
2. View all registered students
3. Search by name or email
4. Filter by subscription status
5. View student scores and test attempts
6. Ban/unban students
7. Delete student accounts

### Payments

1. Navigate to "Payments" from sidebar
2. View payment history
3. Search by payment status
4. Filter by subscription type
5. View revenue summary dashboard

### Analytics

1. Navigate to "Analytics" from sidebar
2. View student growth chart
3. View revenue trends
4. View test attempt statistics
5. View difficulty distribution
6. View key metrics cards

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## Security Notes

- **Firebase Configuration**: Never commit your Firebase config with real credentials to version control. Use environment variables for production.
- **Authentication**: Ensure only authorized admins have access to the Firebase project.
- **Firestore Rules**: Set up proper Firestore security rules to protect your data. The included `firestore.rules` file provides comprehensive security:
  - Only admins can create/update/delete tests and questions
  - Students can only read questions and tests
  - Users can only read their own payment data
  - Admins have full access to all collections
- **Role Verification**: The admin role is verified from Firestore before granting access to protected routes

## Firestore Security Rules

The project includes comprehensive Firestore security rules in `firestore.rules`:

- **Helper Functions**: `isAdmin()` and `isAuthenticated()` for role checking
- **Users Collection**: Users can read their own data; admins can read/write all
- **Questions Collection**: Authenticated users can read; only admins can write
- **Tests Collection**: Authenticated users can read; only admins can write
- **Payments Collection**: Users can read their own payments; admins can read/write all

To deploy the rules:
1. Go to Firebase Console > Firestore Database
2. Click on the "Rules" tab
3. Copy the contents of `firestore.rules`
4. Paste and publish the rules

## Future Enhancements

- Add pagination for large datasets
- Implement lazy loading for better performance
- Add email notifications for students
- Add test scheduling features
- Add question categories and tags
- Add image support for questions
- Add bulk test creation
- Add detailed student performance reports
- Add subscription management automation
- Add multi-language support

## License

MIT
