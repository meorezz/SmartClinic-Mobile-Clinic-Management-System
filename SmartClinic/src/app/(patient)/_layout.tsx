import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { AppColors } from '@/constants/colors';
import { ChatProvider } from '@/context/PatientChatContext';
import { NotificationProvider } from '@/context/NotificationContext';

export default function PatientLayout() {
  return (
    <NotificationProvider>
      <ChatProvider>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: AppColors.primary,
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
          <Tabs.Screen name="index" options={{ title: 'Home',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="home-outline" size={size} color={color} /> }} />
          <Tabs.Screen name="appointments" options={{ title: 'Appointments',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="calendar-outline" size={size} color={color} /> }} />
          <Tabs.Screen name="medical-records" options={{ title: 'Records',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="file-document-outline" size={size} color={color} /> }} />
          <Tabs.Screen name="chat" options={{ title: 'Reyna',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="medical-bag" size={size} color={color} /> }} />
          <Tabs.Screen name="billing" options={{ title: 'Billing',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="credit-card-outline" size={size} color={color} /> }} />
          <Tabs.Screen name="prescriptions" options={{ title: 'Prescriptions',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="medical-bag" size={size} color={color} /> }} />
          <Tabs.Screen name="profile" options={{ title: 'Profile',
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="account-outline" size={size} color={color} /> }} />
          <Tabs.Screen name="notifications" options={{ href: null, headerShown: false }} />
        </Tabs>
      </ChatProvider>
    </NotificationProvider>
  );
}
