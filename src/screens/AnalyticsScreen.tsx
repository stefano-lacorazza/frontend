import React, { useState, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../theme/ThemeContext';
import api from '../services/api';
import { MaterialCommunityIcons } from '@expo/vector-icons';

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

interface AnalyticsData {
  month: number;
  year: number;
  household_totals: HouseholdTotals;
  expense_by_category: ExpenseCategory[];
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function AnalyticsScreen() {
  const { colors } = useTheme();
  
  const [currentDate, setCurrentDate] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AnalyticsData | null>(null);

  const fetchAnalytics = async (date: Date) => {
    setLoading(true);
    const month = date.getMonth() + 1;
    const year = date.getFullYear();
    try {
      const res = await api.get('dashboard/', { params: { month, year } });
      setData(res.data);
    } catch (e) {
      console.warn('Failed to load analytics', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchAnalytics(currentDate);
    }, [currentDate])
  );

  const adjustMonth = (offset: number) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + offset);
    setCurrentDate(newDate);
  };

  const formatCurrency = (val: number) => {
    return `$${Number(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const monthYearString = `${MONTH_NAMES[currentDate.getMonth()]} ${currentDate.getFullYear()}`;

  if (loading && !data) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const income = data?.household_totals.income || 0;
  const expense = data?.household_totals.expense || 0;
  const maxBarValue = Math.max(income, expense, 1); // Avoid division by zero
  
  const incomeBarHeight = (income / maxBarValue) * 150;
  const expenseBarHeight = (expense / maxBarValue) * 150;
  
  const burnRate = income > 0 ? (expense / income) * 100 : 0;
  const totalCategoryExpenses = data?.expense_by_category.reduce((sum, item) => sum + Number(item.amount), 0) || 0;

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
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

      {/* Comparative Income vs Expense Chart */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 16 }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Income vs. Expenses</Text>
        
        <View style={styles.chartContainer}>
          {/* Income Bar */}
          <View style={styles.barWrapper}>
            <Text style={[styles.barValueText, { color: colors.income }]}>{formatCurrency(income)}</Text>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  {
                    height: Math.max(incomeBarHeight, 8),
                    backgroundColor: colors.income,
                  },
                ]}
              />
            </View>
            <Text style={[styles.barLabel, { color: colors.text }]}>Income</Text>
          </View>
          
          {/* Expense Bar */}
          <View style={styles.barWrapper}>
            <Text style={[styles.barValueText, { color: colors.expense }]}>{formatCurrency(expense)}</Text>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  {
                    height: Math.max(expenseBarHeight, 8),
                    backgroundColor: colors.expense,
                  },
                ]}
              />
            </View>
            <Text style={[styles.barLabel, { color: colors.text }]}>Expenses</Text>
          </View>
        </View>

        {income > 0 && (
          <View style={[styles.infoCallout, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <MaterialCommunityIcons name="information-outline" size={20} color={colors.primary} />
            <Text style={[styles.calloutText, { color: colors.textSecondary }]}>
              You spent <Text style={{ color: colors.text, fontWeight: 'bold' }}>{burnRate.toFixed(1)}%</Text> of your household income this month.
            </Text>
          </View>
        )}
      </View>

      {/* Expense by Category List */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 16, marginBottom: 24 }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Expense Breakdown</Text>
        
        {data?.expense_by_category.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No expense transactions logged this month.</Text>
        ) : (
          data?.expense_by_category.map((item) => {
            const pct = totalCategoryExpenses > 0 ? (item.amount / totalCategoryExpenses) * 100 : 0;
            return (
              <View key={item.category_id} style={styles.categoryBreakdownRow}>
                <View style={styles.rowHeader}>
                  <View style={styles.catNameContainer}>
                    <View style={[styles.catIconCircle, { backgroundColor: item.color + '20' }]}>
                      <MaterialCommunityIcons name={item.icon as any} size={20} color={item.color} />
                    </View>
                    <Text style={[styles.catName, { color: colors.text }]}>{item.name}</Text>
                  </View>
                  <View style={styles.catValues}>
                    <Text style={[styles.catAmount, { color: colors.text }]}>{formatCurrency(item.amount)}</Text>
                    <Text style={[styles.catPct, { color: colors.textSecondary }]}>{pct.toFixed(0)}%</Text>
                  </View>
                </View>
                
                {/* Horizontal Progress Bar */}
                <View style={[styles.horizontalBarBg, { backgroundColor: colors.background }]}>
                  <View
                    style={[
                      styles.horizontalBarFill,
                      {
                        width: `${pct}%`,
                        backgroundColor: item.color,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })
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
  card: {
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: 200,
    marginBottom: 16,
    paddingBottom: 10,
  },
  barWrapper: {
    alignItems: 'center',
    width: '40%',
  },
  barValueText: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  barTrack: {
    height: 150,
    width: 24,
    justifyContent: 'flex-end',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 12,
  },
  barLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
  },
  infoCallout: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    gap: 8,
  },
  calloutText: {
    fontSize: 13,
    flex: 1,
  },
  categoryBreakdownRow: {
    marginBottom: 16,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  catNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  catIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  catName: {
    fontSize: 14,
    fontWeight: '600',
  },
  catValues: {
    alignItems: 'flex-end',
  },
  catAmount: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  catPct: {
    fontSize: 11,
    marginTop: 1,
  },
  horizontalBarBg: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  horizontalBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 14,
  },
});
