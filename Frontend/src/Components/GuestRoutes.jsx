import { Navigate } from 'react-router-dom'
import { useAuth } from '../Context/AuthContext'

const GuestRoutes = ({ children }) => {
    const { isLoggedIn, loading } = useAuth()

    if (loading) return null

    if (isLoggedIn) {
        return <Navigate to='/' replace />
    }

    return children
};

export default GuestRoutes
