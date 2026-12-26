import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import AsyncStorage from '../utils/storage';
import { registerLogout, authFetch } from '../utils/authFetch';
import { API_URL } from '../config/api';

import { DeliveryAddress } from '../types';
import { wsService } from '../services/WebSocketService';

export type UserRole = 'customer' | 'shopkeeper' | 'delivery_man' | 'admin';

export interface UserProfile {
  id?: string;
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
  dob?: string;
  profilePicture?: string;
  savedAddresses?: DeliveryAddress[];
  role?: string;
  vehicleType?: string;
  vehicleNumber?: string;
  verificationStatus?: 'unverified' | 'pending' | 'verified' | 'rejected';
  documents?: {
    drivingLicense?: string;
    vehicleRC?: string;
    vehicleRc?: string;
    identityProof?: string;
    nationalId?: string;
    drivingLicenseImg?: string;
    drivingLicenseNumber?: string;
    vehicleRcImg?: string;
    vehicleRcNumber?: string;
    nationalIdImg?: string;
    nationalIdNumber?: string;
  };
  bankDetails?: {
    accountNumber?: string;
    ifsc?: string;
    ifscCode?: string;
    upiId?: string;
  };
  isOnline?: boolean;
  currentLocation?: {
    latitude?: number;
    longitude?: number;
    address?: string;
  };
}

interface UserContextType {
  role: UserRole;
  setRole: (role: UserRole) => void;
  userId: string | null;
  setUserId: (id: string | null) => void;
  isAuthenticated: boolean;
  setIsAuthenticated: (auth: boolean) => void;
  checkingAuth: boolean;
  /** Save both tokens to storage and update auth state. Called after login/register. */
  saveTokens: (accessToken: string, refreshToken: string) => Promise<void>;
  /** Force-logout: clear all tokens and reset auth state. */
  logout: () => Promise<void>;
  /** Global cached user profile */
  userProfile: UserProfile | null;
  /** Manually force a re-fetch of the user profile from the backend */
  refreshUserProfile: () => Promise<void>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<UserRole>('customer');
  const [userId, setUserIdState] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticatedState] = useState<boolean>(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  // ── Logout ────────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    wsService.disconnect();
    setIsAuthenticatedState(false);
    setUserIdState(null);
    setRoleState('customer');
    setUserProfile(null);
    try {
      await AsyncStorage.removeItem('userToken');
      await AsyncStorage.removeItem('refreshToken');
      await AsyncStorage.removeItem('userRole');
      await AsyncStorage.removeItem('userId');
      await AsyncStorage.removeItem('lastLoginUser');
    } catch (e) {
      console.error('Failed to clear session:', e);
    }
  }, []);

  // ── Silent refresh ────────────────────────────────────────────────────────
  /**
   * Try to get a fresh access token using the stored refresh token.
   * Returns true if successful, false if the refresh token is also invalid/expired.
   */
  const silentRefresh = useCallback(async (): Promise<boolean> => {
    const storedRefreshToken = await AsyncStorage.getItem('refreshToken');
    if (!storedRefreshToken) return false;

    try {
      const res = await fetch(`${API_URL}/users/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: storedRefreshToken }),
      });

      if (!res.ok) return false;

      const data = await res.json();
      if (data.accessToken) {
        await AsyncStorage.setItem('userToken', data.accessToken);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  // ── App startup: restore persistent session ─────────────────────────────
  useEffect(() => {
    const loadSession = async () => {
      try {
        const storedUserId = await AsyncStorage.getItem('userId');
        const storedRole = await AsyncStorage.getItem('userRole');
        const storedToken = await AsyncStorage.getItem('userToken');

        // Restore session immediately if local tokens and credentials exist
        if (storedToken && storedUserId && storedRole) {
          setRoleState(storedRole as UserRole);
          setUserIdState(storedUserId);
          setIsAuthenticatedState(true);

          // Attempt a non-blocking background refresh to obtain a fresh access token
          silentRefresh().catch(() => {
            // Background refresh failed (offline or transient error) — retain existing session
          });
        }
      } catch (error) {
        console.error('Failed to load session:', error);
      } finally {
        setCheckingAuth(false);
      }
    };

    loadSession();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Register logout with authFetch so 401s can auto-logout ────────────────
  useEffect(() => {
    registerLogout(logout);
  }, [logout]);

  // ── Profile Caching ───────────────────────────────────────────────────────
  const refreshUserProfile = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await authFetch(`${API_URL}/users/profile`);
      if (res.ok) {
        const data = await res.json();
        setUserProfile(data);
      }
    } catch (e) {
      console.error('Error refreshing global profile:', e);
    }
  }, [userId]);

  useEffect(() => {
    if (isAuthenticated && userId) {
      refreshUserProfile();
      wsService.connect(userId, role);
    } else {
      setUserProfile(null);
    }
  }, [isAuthenticated, userId, role, refreshUserProfile]);

  // ── Setters ───────────────────────────────────────────────────────────────
  const setRole = async (newRole: UserRole) => {
    setRoleState(newRole);
    try {
      await AsyncStorage.setItem('userRole', newRole);
    } catch (e) {
      console.error(e);
    }
  };

  const setUserId = async (id: string | null) => {
    setUserIdState(id);
    try {
      if (id) {
        await AsyncStorage.setItem('userId', id);
      } else {
        await AsyncStorage.removeItem('userId');
      }
    } catch (e) {
      console.error(e);
    }
  };

  /** Legacy setter — use `logout()` to log out, use `saveTokens()` to log in. */
  const setIsAuthenticated = async (auth: boolean) => {
    if (!auth) {
      await logout();
    } else {
      setIsAuthenticatedState(true);
    }
  };

  /** Called after a successful login/register to persist both tokens. */
  const saveTokens = async (accessToken: string, refreshToken: string) => {
    await AsyncStorage.setItem('userToken', accessToken);
    await AsyncStorage.setItem('refreshToken', refreshToken);
    setIsAuthenticatedState(true);
  };

  return (
    <UserContext.Provider
      value={{
        role,
        setRole,
        userId,
        setUserId,
        isAuthenticated,
        setIsAuthenticated,
        checkingAuth,
        saveTokens,
        logout,
        userProfile,
        refreshUserProfile,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
}
