import React from 'react';
import { useAppStore } from '../../stores/appStore';
import { UtensilsCrossed, ClipboardList, BarChart3, Library } from 'lucide-react';

export const HomeScreen: React.FC = () => {
  const { setActiveTab } = useAppStore();

  const cards = [
    {
      icon: <UtensilsCrossed className="w-6 h-6 text-blue-600" />,
      bg: 'bg-blue-50',
      title: 'Meal Templates',
      description: 'Build reusable meals from your ingredients.',
      action: () => setActiveTab('meals'),
      cta: 'Go to Meals',
    },
    {
      icon: <ClipboardList className="w-6 h-6 text-green-600" />,
      bg: 'bg-green-50',
      title: "Today's Log",
      description: 'Log meals, ingredients, and weight.',
      action: () => setActiveTab('log'),
      cta: 'Open Log',
    },
    {
      icon: <BarChart3 className="w-6 h-6 text-purple-600" />,
      bg: 'bg-purple-50',
      title: 'Dashboard',
      description: 'Track your daily nutrition goals.',
      action: () => setActiveTab('dashboard'),
      cta: 'View Dashboard',
    },
    {
      icon: <Library className="w-6 h-6 text-amber-600" />,
      bg: 'bg-amber-50',
      title: 'Ingredients',
      description: 'Add and manage your ingredients.',
      action: () => setActiveTab('library'),
      cta: 'Open Ingredients',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">🥗 Nutrient</h1>
        <p className="text-gray-500 mt-1">
          {new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {cards.map((card) => (
          <button
            key={card.title}
            onClick={card.action}
            className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 text-left hover:shadow-md transition-shadow group"
          >
            <div
              className={`w-11 h-11 rounded-xl ${card.bg} flex items-center justify-center mb-4`}
            >
              {card.icon}
            </div>
            <h2 className="font-semibold text-gray-900 mb-1">{card.title}</h2>
            <p className="text-sm text-gray-500 mb-3">{card.description}</p>
            <span className="text-sm font-medium text-blue-600 group-hover:text-blue-700 transition-colors">
              {card.cta} →
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
