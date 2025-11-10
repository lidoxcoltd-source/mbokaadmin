import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthContext } from '../auth/AuthContext';

const PrivateRoute = ({ children }) => {
  const { user, loading } = useAuthContext();

  if (loading) {
    // You can render a loading spinner here if you want
    return <div>Loading...</div>;
  }

  return user ? children : <Navigate to="/login" />;
};

export default PrivateRoute;
