import { useState } from "react";
import { Link } from "wouter";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import {
  useGetCustomer,
  useRecordCustomerPayment,
  useDeleteCustomer,
  useListTransactions,
  getGetCustomerQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CreditCard,
  History,
  Phone,
  Mail,
  User,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { useLocation } from "wouter";

export default function CustomerDetail({ params }: { params: { id: string } }) {
  const customerId = parseInt(params.id, 10);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState<number | "">("");
  const [paymentNote, setPaymentNote] = useState("");

  const { data: detail, isLoading } = useGetCustomer(customerId);
  const { data: transactions, isLoading: isLoadingTx } = useListTransactions({ customerId });
  const recordPayment = useRecordCustomerPayment();
  const deleteCustomer = useDeleteCustomer();

  const handleRecordPayment = () => {
    if (!paymentAmount || Number(paymentAmount) <= 0) {
      toast({
        title: "Invalid amount",
        description: "Please enter a valid payment amount",
        variant: "destructive"
      });
      return;
    }

    recordPayment.mutate(
      {
        id: customerId,
        data: {
          amount: Number(paymentAmount),
          note: paymentNote || undefined,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Payment recorded successfully" });
          setIsPaymentOpen(false);
          setPaymentAmount("");
          setPaymentNote("");
          queryClient.invalidateQueries({ queryKey: getGetCustomerQueryKey(customerId) });
        },
        onError: (err: any) => {
          toast({
            title: "Error recording payment",
            description: err?.error || "Unknown error",
            variant: "destructive",
          });
        },
      }
    );
  };

  const handleDelete = () => {
    deleteCustomer.mutate(
      { id: customerId },
      {
        onSuccess: () => {
          toast({ title: "Customer deleted successfully" });
          setLocation("/customers");
        },
        onError: (err: any) => {
          toast({
            title: "Error deleting customer",
            description: err?.error || "Unknown error",
            variant: "destructive",
          });
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-24" />
        <Card>
          <CardHeader>
            <Skeleton className="h-8 w-48 mb-2" />
            <Skeleton className="h-4 w-64" />
          </CardHeader>
        </Card>
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-muted-foreground">
        <User className="h-12 w-12 mb-4 opacity-20" />
        <p>Customer not found</p>
        <Link href="/customers" className="mt-4">
          <Button variant="outline">Back to Customers</Button>
        </Link>
      </div>
    );
  }

  const { customer, payments } = detail;

  return (
    <div className="space-y-6">
      <Link href="/customers">
        <Button variant="ghost" size="sm" className="mb-2 -ml-3">
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Customers
        </Button>
      </Link>

      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{customer.name}</h1>
          <div className="flex items-center gap-4 mt-2 text-muted-foreground">
            <span className="flex items-center"><Phone className="mr-1 h-4 w-4" />{customer.phone}</span>
            {customer.email && <span className="flex items-center"><Mail className="mr-1 h-4 w-4" />{customer.email}</span>}
          </div>
        </div>

        <div className="flex gap-2 w-full sm:w-auto">
          <Dialog open={isPaymentOpen} onOpenChange={setIsPaymentOpen}>
            <DialogTrigger asChild>
              <Button className="flex-1 sm:flex-none">
                <CreditCard className="mr-2 h-4 w-4" /> Record Payment
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Record Payment</DialogTitle>
                <DialogDescription>
                  Record a payment received from {customer.name}.
                  Current outstanding: {formatCurrency(customer.totalCredit)}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="amount">Amount Received (₹) *</Label>
                  <Input
                    id="amount"
                    type="number"
                    min="1"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value ? Number(e.target.value) : "")}
                    placeholder="1000"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="note">Note (Optional)</Label>
                  <Input
                    id="note"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="Paid in cash"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsPaymentOpen(false)}>Cancel</Button>
                <Button onClick={handleRecordPayment} disabled={recordPayment.isPending || !paymentAmount}>
                  {recordPayment.isPending ? "Saving..." : "Save Payment"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="icon" className="text-destructive">
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete {customer.name} and all their records. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className={customer.totalCredit > 0 ? "border-destructive/50" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Outstanding Udhaar</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-bold ${customer.totalCredit > 0 ? 'text-destructive' : ''}`}>
              {formatCurrency(customer.totalCredit)}
            </div>
            {customer.totalCredit > 0 && (
              <p className="text-xs text-destructive/80 mt-1 flex items-center">
                This customer has pending dues.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Customer Since</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">
              {formatDateTime(customer.createdAt).split(',')[0]}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Last updated: {formatDateTime(customer.updatedAt).split(',')[0]}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="transactions" className="w-full">
        <TabsList className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex">
          <TabsTrigger value="transactions">Sales History</TabsTrigger>
          <TabsTrigger value="payments">Payments Received</TabsTrigger>
        </TabsList>
        <TabsContent value="transactions" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Sales History</CardTitle>
              <CardDescription>All cash and credit sales for this customer.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 sm:p-6 sm:pt-0">
              <div className="border rounded-md bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Total Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoadingTx ? (
                      [...Array(3)].map((_, i) => (
                        <TableRow key={i}>
                          <TableCell><Skeleton className="h-4 w-[120px]" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-[80px]" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-[80px] ml-auto" /></TableCell>
                        </TableRow>
                      ))
                    ) : transactions?.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="h-32 text-center text-muted-foreground">
                          <History className="h-8 w-8 mx-auto mb-2 opacity-20" />
                          No sales history found
                        </TableCell>
                      </TableRow>
                    ) : (
                      transactions?.map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell>{formatDateTime(tx.createdAt)}</TableCell>
                          <TableCell>
                            <Badge variant={tx.type === 'credit' ? "secondary" : "outline"} className="capitalize">
                              {tx.type}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {formatCurrency(tx.totalAmount)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="payments" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Payment History</CardTitle>
              <CardDescription>All payments recorded toward udhaar.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 sm:p-6 sm:pt-0">
              <div className="border rounded-md bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Note</TableHead>
                      <TableHead className="text-right">Amount Received</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments?.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="h-32 text-center text-muted-foreground">
                          <CreditCard className="h-8 w-8 mx-auto mb-2 opacity-20" />
                          No payment history found
                        </TableCell>
                      </TableRow>
                    ) : (
                      payments?.map((payment) => (
                        <TableRow key={payment.id}>
                          <TableCell>{formatDateTime(payment.createdAt)}</TableCell>
                          <TableCell className="text-muted-foreground">{payment.note || "-"}</TableCell>
                          <TableCell className="text-right font-medium text-green-600">
                            +{formatCurrency(payment.amount)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
