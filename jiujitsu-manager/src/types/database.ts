export interface StudentDashboard {
  id: string;
  full_name: string;
  phone: string | null;
  photo_url: string | null;
  qr_code_token: string;
  current_belt: string;
  current_stripes: number;
  last_promotion_date: string;
  status: 'active' | 'inactive' | 'suspended' | 'scholarship';
  unit_name: string;
  plan_name: string | null;
  monthly_fee: number;
  classes_since_last_promotion: number;
  total_classes: number;
  overdue_payments_count: number;
  is_present_today?: boolean;
}

export interface PaymentRecord {
  id: string;
  student_id: string;
  student_name: string;
  student_phone: string | null;
  unit_name: string;
  reference_month: string;
  due_date: string;
  final_amount: number;
  status: 'pending' | 'paid' | 'overdue' | 'canceled' | 'exempt';
  payment_method: string | null;
}