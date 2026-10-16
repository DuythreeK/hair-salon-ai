import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ServicesScreen } from './src/screens/ServicesScreen';

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <ServicesScreen />
    </SafeAreaProvider>
  );
}

export default App;

