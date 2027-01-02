import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { Ionicons } from '@expo/vector-icons';
import { getBaseUrl } from '@/services/api';

WebBrowser.maybeCompleteAuthSession();

export default function GoogleSignInButton({
  label = 'Continue with Google',
  role = 'USER',
  providerType = null,
  disabled = false,
  loading = false,
  onSuccess,
  onError,
}) {
  const [authInProgress, setAuthInProgress] = useState(false);

  const handlePress = async () => {
    if (disabled || loading || authInProgress) return;
    setAuthInProgress(true);

    try {
      const returnUrl = Linking.createURL('auth-callback');
      const baseUrl = getBaseUrl().replace(/\/+$/, '');
      const params = new URLSearchParams({
        redirect_uri: returnUrl,
        role: role || 'USER',
      });
      if (providerType) {
        params.append('providerType', providerType);
      }

      const startUrl = `${baseUrl}/auth/google/start?${params.toString()}`;
      const result = await WebBrowser.openAuthSessionAsync(startUrl, returnUrl);

      if (result.type === 'success' && result.url) {
        const parsed = Linking.parse(result.url);
        const query = parsed?.queryParams || {};

        if (query.error) {
          onError?.(String(query.error));
          return;
        }
        if (query.token) {
          onSuccess?.({
            token: String(query.token),
            isNewUser: query.isNewUser === '1' || query.isNewUser === 'true',
          });
          return;
        }
        onError?.('Google Sign-In did not return a session token. Please try again.');
      } else if (result.type === 'cancel' || result.type === 'dismiss') {
        // User closed the browser sheet; no error banner needed
      } else {
        onError?.('Google Sign-In could not be completed. Please try again.');
      }
    } catch (err) {
      onError?.(err?.message || 'Google Sign-In failed. Please try again.');
    } finally {
      setAuthInProgress(false);
    }
  };

  const busy = loading || authInProgress;
  const isDisabled = disabled || busy;

  return (
    <View style={styles.wrapper}>
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      <TouchableOpacity
        style={[styles.googleBtn, isDisabled && styles.googleBtnDisabled]}
        onPress={handlePress}
        disabled={isDisabled}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        {busy ? (
          <ActivityIndicator size="small" color="#0F172A" />
        ) : (
          <>
            <Ionicons name="logo-google" size={18} color="#DB4437" />
            <Text style={styles.googleBtnText}>{label}</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 16,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
    textTransform: 'uppercase',
  },
  googleBtn: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleBtnDisabled: {
    opacity: 0.6,
  },
  googleBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
});
