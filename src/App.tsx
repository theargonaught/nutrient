import React, { Suspense, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './config/firebase';
import { useAppStore } from './stores/appStore';
import { AuthScreen } from './components/AuthScreen';
import { NavBar } from './components/NavBar';
import {
  HomeScreen,
  LogScreen,
  DashboardScreen,
  LibraryScreen,
  MealsScreen,
  DataScreen,
  SummaryScreen,
  SettingsScreen,
} from './components/Screens';
import { Toaster } from 'react-hot-toast';
import { OfflineBanner } from './components/OfflineBanner';

function App() {
  const { user, setUser, activeTab } = useAppStore();
  const [isInitializing, setIsInitializing] = React.useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setIsInitializing(false);
    });

    return unsubscribe;
  }, [setUser]);

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading Nutrient...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const renderScreen = () => {
    switch (activeTab) {
      case 'home':
        return <HomeScreen />;
      case 'log':
        return <LogScreen />;
      case 'dashboard':
        return <DashboardScreen />;
      case 'library':
        return <LibraryScreen />;
      case 'meals':
        return <MealsScreen />;
      case 'data':
        return <DataScreen />;
      case 'summary':
        return <SummaryScreen />;
      case 'settings':
        return <SettingsScreen />;
      default:
        return <HomeScreen />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 print:bg-white">
      <NavBar />
      <OfflineBanner />
      <Suspense
        fallback={
          <div className="py-16 text-center">
            <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto" />
          </div>
        }
      >
        {renderScreen()}
      </Suspense>
      <Toaster position="bottom-right" />
    </div>
  );
}

export default App;
