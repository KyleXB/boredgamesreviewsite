import { BrowserRouter, Routes, Route } from 'react-router'
import { AuthProvider } from './context/AuthContext'
import Header from './components/Header'
import HomePage from './pages/HomePage'
import GamePage from './pages/GamePage'
import LoginPage from './pages/LoginPage_1'
import SignupPage from './pages/SignupPage_1'
import ForgotPasswordPage from './pages/ForgotPasswordPage_1'
import SearchPage from './pages/SearchPage'
import AddGamePage from './pages/AddGamePage'
import ModerationUsersPage from './pages/ModerationUsersPage'
import ProfilePage from './pages/ProfilePage'
import './App.css'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Header />

        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/game/:gameId" element={<GamePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<SignupPage />} />
          <Route path="/forgot" element={<ForgotPasswordPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/moderation/add-game" element={<AddGamePage />} />
          <Route path="/moderation/users" element={<ModerationUsersPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}