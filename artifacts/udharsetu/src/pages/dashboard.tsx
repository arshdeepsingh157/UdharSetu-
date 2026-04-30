import {
  useGetAnalyticsSummary,
  useGetSalesTrend,
  useGetTopProducts,
  useGetRecentActivity,
  useGetTopDebtors,
} from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownToLine,
  ArrowUpToLine,
  CreditCard,
  IndianRupee,
  Package,
  TrendingUp,
  Users,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format, parseISO } from "date-fns";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetAnalyticsSummary();
  const { data: trend, isLoading: isLoadingTrend } = useGetSalesTrend();
  const { data: topProducts, isLoading: isLoadingProducts } = useGetTopProducts();
  const { data: activity, isLoading: isLoadingActivity } = useGetRecentActivity();
  const { data: debtors, isLoading: isLoadingDebtors } = useGetTopDebtors();

  if (isLoadingSummary) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <Skeleton className="h-4 w-[100px]" />
                <Skeleton className="h-4 w-4" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-[120px] mb-1" />
                <Skeleton className="h-3 w-[80px]" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
          <Card className="lg:col-span-4">
            <CardHeader>
              <Skeleton className="h-6 w-[150px] mb-2" />
              <Skeleton className="h-4 w-[250px]" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[300px] w-full" />
            </CardContent>
          </Card>
          <Card className="lg:col-span-3">
            <CardHeader>
              <Skeleton className="h-6 w-[150px] mb-2" />
              <Skeleton className="h-4 w-[200px]" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[300px] w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const pieData = [
    { name: "Cash", value: summary?.cashSalesMonth || 0, color: "hsl(var(--primary))" },
    { name: "Credit", value: summary?.creditSalesMonth || 0, color: "hsl(var(--secondary))" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Sales</CardTitle>
            <IndianRupee className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(summary?.todaySales || 0)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Profit: {formatCurrency(summary?.todayProfit || 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monthly Sales</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(summary?.monthSales || 0)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Profit: {formatCurrency(summary?.monthProfit || 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-destructive">Total Udhaar</CardTitle>
            <CreditCard className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {formatCurrency(summary?.totalCreditOutstanding || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Outstanding credit</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Low Stock</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.lowStockCount || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Products needing restock</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-full lg:col-span-4">
          <CardHeader>
            <CardTitle>Sales Trend</CardTitle>
            <CardDescription>Sales and profit over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent className="pl-0">
            {isLoadingTrend ? (
              <Skeleton className="h-[300px] w-full" />
            ) : (
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={trend || []}
                    margin={{ top: 10, right: 30, left: 10, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--secondary))" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(var(--secondary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(value) => format(parseISO(value), "dd MMM")}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                      dy={10}
                    />
                    <YAxis
                      tickFormatter={(value) => `₹${value / 1000}k`}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                    />
                    <Tooltip
                      formatter={(value: number) => formatCurrency(value)}
                      labelFormatter={(label: string) => format(parseISO(label), "dd MMM yyyy")}
                      contentStyle={{
                        backgroundColor: "hsl(var(--background))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "var(--radius)",
                      }}
                    />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      name="Sales"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorSales)"
                    />
                    <Area
                      type="monotone"
                      dataKey="profit"
                      name="Profit"
                      stroke="hsl(var(--secondary))"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorProfit)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-full lg:col-span-3">
          <CardHeader>
            <CardTitle>Cash vs Credit (Monthly)</CardTitle>
            <CardDescription>Revenue split for the current month</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => formatCurrency(value)} />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="col-span-full lg:col-span-1 flex flex-col">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest sales and payments</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto max-h-[400px]">
            {isLoadingActivity ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="flex items-center space-x-4">
                    <Skeleton className="h-8 w-8 rounded-full" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-4 w-[150px]" />
                      <Skeleton className="h-3 w-[100px]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : activity?.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-muted-foreground h-full py-8">
                <p>No recent activity</p>
              </div>
            ) : (
              <div className="space-y-6">
                {activity?.map((item) => (
                  <div key={item.id} className="flex items-start gap-4">
                    <div className={`p-2 rounded-full mt-0.5 ${item.kind === 'payment' ? 'bg-secondary/10 text-secondary' : 'bg-primary/10 text-primary'}`}>
                      {item.kind === 'payment' ? <ArrowDownToLine className="w-4 h-4" /> : <ArrowUpToLine className="w-4 h-4" />}
                    </div>
                    <div className="flex-1 space-y-1">
                      <p className="text-sm font-medium leading-none">{item.label}</p>
                      {item.sublabel && (
                        <p className="text-xs text-muted-foreground">{item.sublabel}</p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {format(parseISO(item.createdAt), "dd MMM, hh:mm a")}
                      </p>
                    </div>
                    <div className={`text-sm font-medium ${item.kind === 'payment' ? 'text-secondary' : ''}`}>
                      {item.kind === 'payment' ? '+' : ''}{formatCurrency(item.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-full lg:col-span-1 flex flex-col">
          <CardHeader>
            <CardTitle>Top Products</CardTitle>
            <CardDescription>By revenue (last 30 days)</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto max-h-[400px]">
            {isLoadingProducts ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : topProducts?.length === 0 ? (
               <div className="flex flex-col items-center justify-center text-muted-foreground h-full py-8">
               <Package className="w-8 h-8 mb-2 opacity-20" />
               <p>No products sold yet</p>
             </div>
            ) : (
              <div className="space-y-4">
                {topProducts?.map((product) => (
                  <div key={product.productId} className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-sm font-medium leading-none">{product.name}</p>
                      <p className="text-xs text-muted-foreground">{product.unitsSold} units sold</p>
                    </div>
                    <div className="text-sm font-medium">{formatCurrency(product.revenue)}</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-full lg:col-span-1 flex flex-col">
          <CardHeader>
            <CardTitle>Top Debtors</CardTitle>
            <CardDescription>Highest outstanding balances</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto max-h-[400px]">
            {isLoadingDebtors ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : debtors?.length === 0 ? (
               <div className="flex flex-col items-center justify-center text-muted-foreground h-full py-8">
               <Users className="w-8 h-8 mb-2 opacity-20" />
               <p>No outstanding udhaar</p>
             </div>
            ) : (
              <div className="space-y-4">
                {debtors?.map((debtor) => (
                  <div key={debtor.id} className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-sm font-medium leading-none">{debtor.name}</p>
                      <p className="text-xs text-muted-foreground">{debtor.phone}</p>
                    </div>
                    <div className="text-sm font-medium text-destructive">
                      {formatCurrency(debtor.totalCredit)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
