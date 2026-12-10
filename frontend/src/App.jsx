import { BrowserRouter, Routes, Route } from 'react-router'
import { AuthProvider } from './context/AuthContext'
import { NotFoundPage } from './pages/shared/AccessPages'
import Header from './components/Header'
import HomePage from './pages/guest/HomePage'
import GamePage from './pages/guest/GamePage'
import LoginPage from './pages/auth/LoginPage'
import SignupPage from './pages/auth/SignupPage'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage'
import SearchPage from './pages/guest/SearchPage'
import AddGamePage from './pages/moderation/AddGamePage'
import ModerationUsersPage from './pages/moderation/ModerationUsersPage'
import ModerationGameRequestsPage from './pages/moderation/ModerationGameRequestsPage'
import ProfilePage from './pages/user/ProfilePage'
import GameRequestPage from './pages/user/GameRequestPage'
import './App.css'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Header />
        <div id="main-content" tabIndex={-1}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/game/:gameId" element={<GamePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<SignupPage />} />
            <Route path="/forgot" element={<ForgotPasswordPage />} />
            <Route path="/search" element={<SearchPage />} />          
            <Route path="/moderation/add-game" element={<AddGamePage />} />
            <Route path="/moderation/users" element={<ModerationUsersPage />} />
            <Route path="/moderation/game-requests" element={<ModerationGameRequestsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/request-game" element={<GameRequestPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  )
}
