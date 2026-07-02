import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
  Switch,
  Platform,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import { getApiUrl, setApiUrl } from '../services/api';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function SettingsScreen() {
  const { logout, user } = useAuth();
  const { colors, toggleTheme, isDark } = useTheme();

  const [apiUrl, setApiUrlState] = useState('');
  const [editingUrl, setEditingUrl] = useState(false);
  const [tempUrl, setTempUrl] = useState('');

  useEffect(() => {
    const loadApiUrl = async () => {
      const url = await getApiUrl();
      setApiUrlState(url);
      setTempUrl(url);
    };
    loadApiUrl();
  }, []);

  const handleSaveUrl = async () => {
    if (!tempUrl.trim()) {
      Alert.alert('Error', 'API URL cannot be empty');
      return;
    }
    try {
      await setApiUrl(tempUrl.trim());
      setApiUrlState(tempUrl.trim());
      setEditingUrl(false);
      Alert.alert('Success', 'API Server URL updated');
    } catch (e) {
      Alert.alert('Error', 'Invalid URL format');
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Confirm Logout',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log Out', onPress: logout, style: 'destructive' }
      ]
    );
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Profile Header */}
      <View style={[styles.profileHeader, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={[styles.avatarCircle, { backgroundColor: colors.primary }]}>
          <Text style={styles.avatarText}>{user?.initials || 'U'}</Text>
        </View>
        <Text style={[styles.profileName, { color: colors.text }]}>{user?.display_name || 'User'}</Text>
        <Text style={[styles.profileUsername, { color: colors.textSecondary }]}>@{user?.username || 'username'}</Text>
      </View>

      {/* Settings Sections */}
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Preference</Text>
      
      {/* Theme Toggle */}
      <View style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.rowLabelContainer}>
          <MaterialCommunityIcons name="theme-light-dark" size={24} color={colors.textSecondary} style={styles.rowIcon} />
          <Text style={[styles.rowLabel, { color: colors.text }]}>Dark Theme</Text>
        </View>
        <Switch
          value={isDark}
          onValueChange={toggleTheme}
          trackColor={{ false: colors.border, true: colors.primaryLight }}
          thumbColor={isDark ? colors.primary : '#f4f3f4'}
        />
      </View>

      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>API Connection</Text>

      {/* API Server URL */}
      <View style={[styles.configCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.configHeader}>
          <View style={styles.rowLabelContainer}>
            <MaterialCommunityIcons name="server-network" size={24} color={colors.textSecondary} style={styles.rowIcon} />
            <Text style={[styles.rowLabel, { color: colors.text }]}>Server Address</Text>
          </View>
          
          {!editingUrl ? (
            <TouchableOpacity onPress={() => setEditingUrl(true)}>
              <Text style={[styles.editBtnText, { color: colors.primary }]}>Edit</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {!editingUrl ? (
          <Text style={[styles.urlDisplay, { color: colors.textSecondary }]}>{apiUrl}</Text>
        ) : (
          <View style={styles.editUrlContainer}>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
              value={tempUrl}
              onChangeText={setTempUrl}
              placeholder="Enter API URL"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.actionBtn, styles.cancelBtn, { borderColor: colors.border }]}
                onPress={() => {
                  setTempUrl(apiUrl);
                  setEditingUrl(false);
                }}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: 'bold' }}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.primary }]}
                onPress={handleSaveUrl}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: 'bold' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      <View style={styles.logoutContainer}>
        <TouchableOpacity
          style={[styles.logoutBtn, { borderColor: colors.danger }]}
          onPress={handleLogout}
        >
          <MaterialCommunityIcons name="logout" size={20} color={colors.danger} />
          <Text style={[styles.logoutText, { color: colors.danger }]}>Log Out</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  profileHeader: {
    alignItems: 'center',
    paddingVertical: 28,
    borderBottomWidth: 1,
  },
  avatarCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: 'bold',
  },
  profileName: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  profileUsername: {
    fontSize: 14,
    marginTop: 4,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginHorizontal: 16,
    marginTop: 24,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  rowLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowIcon: {
    marginRight: 12,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  configCard: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    padding: 16,
  },
  configHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  editBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  urlDisplay: {
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  editUrlContainer: {
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    height: 44,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  actionBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    minWidth: 70,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtn: {
    borderWidth: 1,
  },
  logoutContainer: {
    marginTop: 40,
    marginBottom: 40,
    alignItems: 'center',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    height: 48,
    width: '60%',
    gap: 8,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: 'bold',
  },
});
