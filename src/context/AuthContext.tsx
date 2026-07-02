import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { setAuthToken } from '../services/api';

interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  initials: string;
  display_name: string;
}

interface AuthContextProps {
  isLoading: boolean;
  userToken: string | null;
  user: User | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  reloadUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextProps | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [userToken, setUserToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const bootstrapAsync = async () => {
      try {
        const token = await AsyncStorage.getItem('auth_token');
        const savedUserStr = await AsyncStorage.getItem('auth_user');
        
        if (token) {
          setUserToken(token);
          if (savedUserStr) {
            setUser(JSON.parse(savedUserStr));
          }
        }
      } catch (e) {
        console.warn('Failed to restore token', e);
      } finally {
        setIsLoading(false);
      }
    };

    bootstrapAsync();
  }, []);

  const login = async (username: string, password: string) => {
    try {
      const response = await api.post('auth/login/', { username, password });
      const { token, user: userData } = response.data;
      
      setUserToken(token);
      setUser(userData);
      
      await setAuthToken(token);
      await AsyncStorage.setItem('auth_user', JSON.stringify(userData));
    } catch (e: any) {
      const errorMsg = e.response?.data?.non_field_errors?.[0] || 'Invalid username or password';
      throw new Error(errorMsg);
    }
  };

  const logout = async () => {
    setUserToken(null);
    setUser(null);
    await setAuthToken(null);
    await AsyncStorage.removeItem('auth_user');
  };

  const reloadUser = async () => {
    try {
      const response = await api.get('auth/me/');
      setUser(response.data);
      await AsyncStorage.setItem('auth_user', JSON.stringify(response.data));
    } catch (e) {
      console.warn('Failed to reload user details', e);
    }
  };

  return (
    <AuthContext.Provider value={{ isLoading, userToken, user, login, logout, reloadUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
