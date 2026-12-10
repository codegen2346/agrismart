import React, { createContext, useContext, useState } from 'react';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  // App starts with NO active session so user sees the Login/Register entry page first!
  const [currentUser, setCurrentUser] = useState(null);

  const login = (email, password, role = 'farmer') => {
    if (role === 'admin') {
      setCurrentUser({
        name: 'Dr. Anita Sharma',
        email: email || 'admin@agrismart.in',
        role: 'admin',
        designation: 'Senior Agricultural Extension Officer',
        department: 'Dept of Agrometeorology & Crop Security'
      });
    } else {
      setCurrentUser({
        name: 'Rajesh Kumar',
        email: email || 'farmer@agrismart.in',
        role: 'farmer',
        location: 'Ludhiana, Punjab',
        landAcres: 2.5,
        soilType: 'alluvial'
      });
    }
  };

  const signup = (userData) => {
    setCurrentUser({
      name: userData.name,
      email: userData.email,
      role: userData.role || 'farmer',
      location: userData.location || 'Punjab',
      landAcres: userData.landAcres || 2.5,
      soilType: userData.soilType || 'alluvial'
    });
  };

  const logout = () => {
    setCurrentUser(null);
  };

  return (
    <AuthContext.Provider value={{ currentUser, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
