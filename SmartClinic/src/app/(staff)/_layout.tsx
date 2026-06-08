import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { Image } from 'react-native';
import { AppColors } from '@/constants/colors';
import { StaffChatProvider } from '@/context/StaffChatContext';
import { NotificationProvider } from '@/context/NotificationContext';

const BALMOND_AVATAR = require('../../../assets/ChatbotAvatar/balmondbot.png');

const STAFF_COLOR = '#059669';

export default function StaffLayout() {
  return (
    <NotificationProvider>
      <StaffChatProvider>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: STAFF_COLOR,
            tabBarInactiveTintColor: AppColors.textLight,
            tabBarStyle: {
              backgroundColor: AppColors.white,
              borderTopColor: AppColors.border,
              borderTopWidth: 1,
              paddingBottom: 10,
              paddingTop: 10,
              height: 72,
              elevation: 16,
              shadowColor: AppColors.shadow,
              shadowOffset: { width: 0, height: -4 },
              shadowOpacity: 0.06,
              shadowRadius: 14,
            },
            tabBarLabelStyle: {
              fontSize: 11,
              fontWeight: '700',
              letterSpacing: 0.2,
              marginTop: 2,
            },
            tabBarItemStyle: { paddingVertical: 4 },
          }}>
          <Tabs.Screen name="index" options={{ title: 'Dashboard',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="view-grid-outline" size={size} color={color} /> }} />
          <Tabs.Screen name="appointments" options={{ title: 'Appointments',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="calendar-outline" size={size} color={color} /> }} />
          <Tabs.Screen name="patients" options={{ title: 'Patients',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="account-group-outline" size={size} color={color} /> }} />
          <Tabs.Screen name="chat" options={{ title: 'Balmond',
            tabBarIcon: ({ focused }) => <Image source={BALMOND_AVATAR} style={{ width: 28, height: 28, borderRadius: 14, opacity: focused ? 1 : 0.5 }} /> }} />
          <Tabs.Screen name="billing" options={{ title: 'Billing',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="credit-card-outline" size={size} color={color} /> }} />
          <Tabs.Screen name="reports" options={{ title: 'Reports',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="chart-bar" size={size} color={color} /> }} />
          <Tabs.Screen name="profile" options={{ title: 'Profile',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="account-outline" size={size} color={color} /> }} />
          <Tabs.Screen name="notifications" options={{ href: null, headerShown: false }} />
        </Tabs>
      </StaffChatProvider>
    </NotificationProvider>
  );
}
