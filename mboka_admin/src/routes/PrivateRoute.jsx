import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthContext } from '../auth/AuthContext';

const PrivateRoute = ({ children }) => {
  const { user, loading } = useAuthContext();

if (loading) {
    return (
        <div style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: '100vh',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
        }}>
            <div style={{
                width: '60px',
                height: '60px',
                border: '6px solid rgba(255, 255, 255, 0.3)',
                borderTop: '6px solid white',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite'
            }} />
            <style>{`
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
}


  return user ? children : <Navigate to="/login" />;
};

export default PrivateRoute;
