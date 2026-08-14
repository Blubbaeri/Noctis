import { Redirect, usePathname } from 'expo-router';
import React from 'react';

export default function NotFoundScreen() {
  // When Android Media Session wakes the app via notification intent, 
  // it might pass an unrecognized URL. We silently redirect back to the home screen.
  
  return <Redirect href="/" />;
}
