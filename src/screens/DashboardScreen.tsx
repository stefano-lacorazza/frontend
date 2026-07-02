import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import api from '../services/api';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

interface HouseholdTotals {
  income: number;
  expense: number;
  savings: number;
}

interface ExpenseCategory {
  category_id: number;
  name: string;
  color: string;
  icon: string;
  amount: number;
}

interface BudgetProgress {
  budget_id: number;
  category_id: number;
  category_name: string;
  category_color: string;
  category_icon: string;
  budget_amount: number;
  actual_spent: number;
  remaining: number;
  percentage: number;
}

interface DashboardData {
  month: number;
  year: number;
  household_totals: HouseholdTotals;
  expense_by_category: ExpenseCategory[];
  user_budget_progress: BudgetProgress[];
}

interface RecentTransaction {
  id: number;
  user: {
    username: string;
    first_name: string;
    last_name: string;
    initials: string;
    display_name: string;
  };
  category_detail: {
    name: string;
    icon: string;
    color: string;
  };
  amount: string;
  type: 'INCOME' | 'EXPENSE';
  description: string;
  date: string;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function DashboardScreen() {
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  
  const [currentDate, setCurrentDate] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<RecentTransaction[]>([]);

  const fetchDashboardData = async (date: Date) => {
    const month = date.getMonth() + 1;
    const year = date.getFullYear();
    
    try {
      // Fetch stats
      const statsRes = await api.get('dashboard/', { params: { month, year } });
      setData(statsRes.data);
      
      // Fetch recent transactions (limit to 5)
      const txRes = await api.get('transactions/', { params: { month, year } });
      setRecentTransactions(txRes.data.slice(0, 5));
    } catch (e) {
      console.warn('Failed to load dashboard data', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Re-fetch data when the screen gains focus or date changes
  useFocusEffect(
    useCallback(() => {
      fetchDashboardData(currentDate);
    }, [currentDate])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboardData(currentDate);
  };

  const adjustMonth = (offset: number) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + offset);
    setCurrentDate(newDate);
    setLoading(true);
  };

  const formatCurrency = (val: number) => {
    return `$${Number(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const getBudgetStatus = (percentage: number) => {
    if (percentage >= 100) return colors.danger;
    if (percentage >= 85) return colors.warning;
    return colors.primary;
  };

  const monthYearString = `${MONTH_NAMES[currentDate.getMonth()]} ${currentDate.getFullYear()}`;

  if (loading && !refreshing && !data) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Calculate user budget totals
  const totalUserBudget = data?.user_budget_progress.reduce((sum, item) => sum + Number(item.budget_amount), 0) || 0;
  const totalUserSpent = data?.user_budget_progress.reduce((sum, item) => sum + Number(item.actual_spent), 0) || 0;
  const budgetPercentage = totalUserBudget > 0 ? (totalUserSpent / totalUserBudget) * 100 : 0;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />
      }
    >
      {/* Month Selector */}
      <View style={[styles.monthSelector, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => adjustMonth(-1)} style={styles.arrowButton}>
          <MaterialCommunityIcons name="chevron-left" size={28} color={colors.text} />
        </TouchableOpacity>
        
        <Text style={[styles.monthText, { color: colors.text }]}>{monthYearString}</Text>
        
        <TouchableOpacity onPress={() => adjustMonth(1)} style={styles.arrowButton}>
          <MaterialCommunityIcons name="chevron-right" size={28} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Summary Section */}
      <View style={styles.summaryContainer}>
        {/* Income Card */}
        <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.badgeIcon, { backgroundColor: colors.primaryLight }]}>
            <MaterialCommunityIcons name="arrow-up-bold-circle-outline" size={24} color={colors.income} />
          </View>
          <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>Income</Text>
          <Text style={[styles.cardValue, { color: colors.income }]}>
            {formatCurrency(data?.household_totals.income || 0)}
          </Text>
        </View>

        {/* Expense Card */}
        <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.badgeIcon, { backgroundColor: isDark ? '#4c1d1d' : '#fee2e2' }]}>
            <MaterialCommunityIcons name="arrow-down-bold-circle-outline" size={24} color={colors.expense} />
          </View>
          <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>Expenses</Text>
          <Text style={[styles.cardValue, { color: colors.expense }]}>
            {formatCurrency(data?.household_totals.expense || 0)}
          </Text>
        </View>
      </View>

      {/* Net Savings Panel */}
      <View style={[styles.savingsPanel, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.savingsRow}>
          <View>
            <Text style={[styles.savingsLabel, { color: colors.textSecondary }]}>Household Net Savings</Text>
            <Text style={[styles.savingsValue, { color: (data?.household_totals.savings || 0) >= 0 ? colors.income : colors.expense }]}>
              {formatCurrency(data?.household_totals.savings || 0)}
            </Text>
          </View>
          <MaterialCommunityIcons
            name={(data?.household_totals.savings || 0) >= 0 ? 'trending-up' : 'trending-down'}
            size={36}
            color={(data?.household_totals.savings || 0) >= 0 ? colors.income : colors.expense}
          />
        </View>
      </View>

      {/* My Budget Summary */}
      {totalUserBudget > 0 && (
        <View style={[styles.sectionContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>My Monthly Budget Progress</Text>
          <View style={styles.budgetStatsRow}>
            <Text style={[styles.budgetSpentText, { color: colors.text }]}>
              {formatCurrency(totalUserSpent)} spent of {formatCurrency(totalUserBudget)}
            </Text>
            <Text style={[styles.budgetPctText, { color: colors.textSecondary }]}>
              {budgetPercentage.toFixed(0)}%
            </Text>
          </View>
          
          {/* Progress Bar */}
          <View style={[styles.progressBarBg, { backgroundColor: colors.border }]}>
            <View
              style={[
                styles.progressBarFill,
                {
                  backgroundColor: getBudgetStatus(budgetPercentage),
                  width: `${Math.min(budgetPercentage, 100)}%`,
                },
              ]}
            />
          </View>
          <Text style={[styles.budgetHelpText, { color: colors.textSecondary }]}>
            This reflects only your personal category budgets and transactions.
          </Text>
        </View>
      )}

      {/* Recent Transactions */}
      <View style={[styles.sectionContainer, { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 24 }]}>
        <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 12 }]}>Recent Transactions</Text>
        
        {recentTransactions.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No transactions logged this month.</Text>
        ) : (
          recentTransactions.map((item) => (
            <View key={item.id} style={[styles.txItem, { borderBottomColor: colors.border }]}>
              <View style={[styles.txCategoryIcon, { backgroundColor: item.category_detail.color + '20' }]}>
                <MaterialCommunityIcons name={item.category_detail.icon as any} size={24} color={item.category_detail.color} />
              </View>
              
              <View style={styles.txInfo}>
                <Text style={[styles.txCategoryName, { color: colors.text }]} numberOfLines={1}>
                  {item.category_detail.name}
                </Text>
                {item.description ? (
                  <Text style={[styles.txDesc, { color: colors.textSecondary }]} numberOfLines={1}>
                    {item.description}
                  </Text>
                ) : null}
                <Text style={[styles.txDate, { color: colors.textSecondary }]}>
                  {item.date}
                </Text>
              </View>
              
              <View style={styles.txRight}>
                <Text style={[styles.txAmount, { color: item.type === 'INCOME' ? colors.income : colors.expense }]}>
                  {item.type === 'INCOME' ? '+' : '-'}{formatCurrency(Number(item.amount))}
                </Text>
                
                {/* User Badge */}
                <View style={[styles.userBadge, { backgroundColor: colors.border }]}>
                  <Text style={[styles.userBadgeText, { color: colors.text }]}>
                    {item.user.initials}
                  </Text>
                </View>
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  arrowButton: {
    padding: 8,
  },
  monthText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  summaryContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  badgeIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardValue: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 4,
  },
  savingsPanel: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  savingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  savingsLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  savingsValue: {
    fontSize: 22,
    fontWeight: 'bold',
    marginTop: 2,
  },
  sectionContainer: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  budgetStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  budgetSpentText: {
    fontSize: 14,
    fontWeight: '500',
  },
  budgetPctText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  progressBarBg: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  budgetHelpText: {
    fontSize: 11,
    fontStyle: 'italic',
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 14,
  },
  txItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  txCategoryIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  txInfo: {
    flex: 1,
  },
  txCategoryName: {
    fontSize: 15,
    fontWeight: '600',
  },
  txDesc: {
    fontSize: 13,
    marginTop: 2,
  },
  txDate: {
    fontSize: 11,
    marginTop: 2,
  },
  txRight: {
    alignItems: 'flex-end',
  },
  txAmount: {
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  userBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  userBadgeText: {
    fontSize: 9,
    fontWeight: 'bold',
  },
});
