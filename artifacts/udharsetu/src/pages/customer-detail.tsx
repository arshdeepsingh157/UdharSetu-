import { useState } from "react";
import { Link, useParams } from "wouter";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import {
  useGetCustomer,
  useRecordCustomerPayment,
  useReturnCustomerItems,
  useDeleteCustomer,
  getGetCustomerQueryKey,
} from "@workspace/api-client-react";
import type { TransactionItem } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CreditCard,
  History,
  Phone,
  Mail,
  User,
  Trash2,
  Banknote,
  Smartphone,
  ChevronDown,
  ChevronRight,
  RotateCcw,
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

export default function CustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const customerId = parseInt(id ?? "0", 10);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState<number | "">("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "card">("cash");
  const [paymentNote, setPaymentNote] = useState("");

  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [returnNote, setReturnNote] = useState("");
  const [returnSelections, setReturnSelections] = useState<{ productId: number; productName: string; maxQty: number; qty: number; unitPrice: number }[]>([]);

  const [expandedTxIds, setExpandedTxIds] = useState<Set<number>>(new Set());

  const { data: detail, isLoading } = useGetCustomer(customerId);
  const recordPayment = useRecordCustomerPayment();
  const returnItems = useReturnCustomerItems();
  const deleteCustomer = useDeleteCustomer();

  const handleRecordPayment = () => {
    if (!paymentAmount || Number(paymentAmount) <= 0) {
      toast({ title: "Invalid amount", variant: "destructive" });
      return;
    }
    recordPayment.mutate(
      { id: customerId, data: { amount: Number(paymentAmount), method: paymentMethod, note: paymentNote || undefined } },
      {
        onSuccess: () => {
          toast({ title: "Payment recorded successfully" });
          setIsPaymentOpen(false);
          setPaymentAmount("");
          setPaymentMethod("cash");
          setPaymentNote("");
          queryClient.invalidateQueries({ queryKey: getGetCustomerQueryKey(customerId) });
        },
        onError: (err: any) => toast({ title: "Error", description: err?.error || "Unknown error", variant: "destructive" }),
      }
    );
  };

  const openReturnDialog = () => {
    if (!detail?.transactions) return;
    // Collect all items from all transactions for this customer
    const allItems: typeof returnSelections = [];
    for (const tx of detail.transactions) {
      if (tx.items) {
        for (const item of tx.items) {
          allItems.push({
            productId: item.productId,
            productName: item.productName,
            maxQty: item.quantity,
            qty: 0,
            unitPrice: item.unitPrice,
          });
        }
      }
    }
    setReturnSelections(allItems);
    setReturnNote("");
    setIsReturnOpen(true);
  };

  const handleReturn = () => {
    const toReturn = returnSelections.filter((s) => s.qty > 0);
    if (toReturn.length === 0) {
      toast({ title: "Select at least one item to return", variant: "destructive" });
      return;
    }
    returnItems.mutate(
      {
        id: customerId,
        data: {
          items: toReturn.map((s) => ({ productId: s.productId, quantity: s.qty, unitPrice: s.unitPrice })),
          note: returnNote || undefined,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Return processed successfully" });
          setIsReturnOpen(false);
          queryClient.invalidateQueries({ queryKey: getGetCustomerQueryKey(customerId) });
        },
        onError: (err: any) => toast({ title: "Return failed", description: err?.error || "Unknown error", variant: "destructive" }),
      }
    );
  };

  const handleDelete = () => {
    deleteCustomer.mutate(
      { id: customerId },
      {
        onSuccess: () => { toast({ title: "Customer deleted" }); setLocation("/customers"); },
        onError: (err: any) => toast({ title: "Error", description: err?.error || "Unknown error", variant: "destructive" }),
      }
    );
  };

  const toggleTx = (id: number) => {
    setExpandedTxIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-24" />
        <Card><CardHeader><Skeleton className="h-8 w-48 mb-2" /><Skeleton className="h-4 w-64" /></CardHeader></Card>
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-muted-foreground">
        <User className="h-12 w-12 mb-4 opacity-20" />
        <p>Customer not found</p>
        <Link href="/customers" className="mt-4"><Button variant="outline">Back to Customers</Button></Link>
      </div>
    );
  }

  const { customer, payments, transactions, returns } = detail;
  const hasItems = transactions?.some((tx) => tx.items && tx.items.length > 0);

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
          {/* Return Items Button */}
          {hasItems && (
            <Button variant="outline" onClick={openReturnDialog} className="flex-1 sm:flex-none">
              <RotateCcw className="mr-2 h-4 w-4" /> Return Items
            </Button>
          )}

          {/* Record Payment Dialog */}
          <Dialog open={isPaymentOpen} onOpenChange={setIsPaymentOpen}>
            <DialogTrigger asChild>
              <Button className="flex-1 sm:flex-none">
                <CreditCard className="mr-2 h-4 w-4" /> Record Payment
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[480px]">
              <DialogHeader>
                <DialogTitle>Record Payment</DialogTitle>
                <DialogDescription>Record a payment from {customer.name}. Outstanding: {formatCurrency(customer.totalCredit)}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                {/* Outstanding items breakdown */}
                {(() => {
                  const openItems = transactions
                    ?.filter((tx) => tx.type === "credit" && tx.status === "open" && tx.items?.length)
                    .flatMap((tx) => tx.items ?? []);
                  if (!openItems || openItems.length === 0) return null;

                  // Aggregate by product name
                  const grouped = openItems.reduce<Record<string, { qty: number; total: number }>>((acc, item) => {
                    if (!acc[item.productName]) acc[item.productName] = { qty: 0, total: 0 };
                    acc[item.productName].qty += item.quantity;
                    acc[item.productName].total += item.lineTotal;
                    return acc;
                  }, {});

                  return (
                    <div className="rounded-lg border bg-muted/30">
                      <div className="px-3 py-2 text-xs font-semibold text-muted-foreground border-b">
                        Pending Items
                      </div>
                      <div className="divide-y max-h-40 overflow-y-auto">
                        {Object.entries(grouped).map(([name, { qty, total }]) => (
                          <div key={name} className="flex items-center justify-between px-3 py-1.5 text-sm">
                            <span className="font-medium">{name} <span className="text-muted-foreground font-normal">× {qty}</span></span>
                            <span className="font-semibold">{formatCurrency(total)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                <div className="grid gap-2">
                  <Label htmlFor="amount">Amount Received (₹) *</Label>
                  <Input id="amount" type="number" min="1" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value ? Number(e.target.value) : "")} placeholder="1000" />
                </div>
                <div className="grid gap-2">
                  <Label>Payment Method *</Label>
                  <div className="flex gap-2">
                    <Button type="button" variant={paymentMethod === "cash" ? "default" : "outline"} className="flex-1" onClick={() => setPaymentMethod("cash")}><Banknote className="mr-2 h-4 w-4" />Cash</Button>
                    <Button type="button" variant={paymentMethod === "upi" ? "default" : "outline"} className="flex-1" onClick={() => setPaymentMethod("upi")}><Smartphone className="mr-2 h-4 w-4" />UPI</Button>
                    <Button type="button" variant={paymentMethod === "card" ? "default" : "outline"} className="flex-1" onClick={() => setPaymentMethod("card")}><CreditCard className="mr-2 h-4 w-4" />Card</Button>
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="note">Note (Optional)</Label>
                  <Input id="note" value={paymentNote} onChange={(e) => setPaymentNote(e.target.value)} placeholder="Additional notes" />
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

          {/* Delete */}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="icon" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                <AlertDialogDescription>This will permanently delete {customer.name} and all their records.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Return Items Dialog */}
      <Dialog open={isReturnOpen} onOpenChange={setIsReturnOpen}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>Return Items</DialogTitle>
            <DialogDescription>Select items to return. Credit will be reduced accordingly.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[360px] overflow-y-auto space-y-2 py-2">
            {returnSelections.length === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-8">No items found</p>
            ) : (
              returnSelections.map((s, i) => (
                <div key={i} className="flex items-center gap-3 p-2 rounded-md border">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{s.productName}</p>
                    <p className="text-xs text-muted-foreground">{formatCurrency(s.unitPrice)} × max {s.maxQty}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => setReturnSelections((prev) => prev.map((r, j) => j === i ? { ...r, qty: Math.max(0, r.qty - 1) } : r))}>-</Button>
                    <span className="w-6 text-center font-medium">{s.qty}</span>
                    <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => setReturnSelections((prev) => prev.map((r, j) => j === i ? { ...r, qty: Math.min(r.maxQty, r.qty + 1) } : r))}>+</Button>
                  </div>
                  <div className="w-20 text-right text-sm font-medium">{s.qty > 0 ? formatCurrency(s.qty * s.unitPrice) : "—"}</div>
                </div>
              ))
            )}
          </div>
          <div className="grid gap-2 pt-2">
            <Label>Note (Optional)</Label>
            <Input value={returnNote} onChange={(e) => setReturnNote(e.target.value)} placeholder="Reason for return" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsReturnOpen(false)}>Cancel</Button>
            <Button onClick={handleReturn} disabled={returnItems.isPending} variant="destructive">
              <RotateCcw className="mr-2 h-4 w-4" />{returnItems.isPending ? "Processing..." : "Process Return"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className={customer.totalCredit > 0 ? "border-destructive/50" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Outstanding Udhaar</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-bold ${customer.totalCredit > 0 ? 'text-destructive' : ''}`}>{formatCurrency(customer.totalCredit)}</div>
            {customer.totalCredit > 0 && <p className="text-xs text-destructive/80 mt-1">This customer has pending dues.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Customer Since</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">{formatDateTime(customer.createdAt).split(',')[0]}</div>
            <p className="text-xs text-muted-foreground mt-1">Last updated: {formatDateTime(customer.updatedAt).split(',')[0]}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="transactions" className="w-full">
        <TabsList className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex">
          <TabsTrigger value="transactions">Sales History</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="returns">Returns {returns && returns.length > 0 && <Badge variant="destructive" className="ml-1 h-4 px-1 text-xs">{returns.length}</Badge>}</TabsTrigger>
        </TabsList>

        {/* Sales History Tab */}
        <TabsContent value="transactions" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Sales History</CardTitle>
              <CardDescription>Click any row to expand line items.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 sm:p-6 sm:pt-0">
              <div className="border rounded-md bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8"></TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions?.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                          <History className="h-8 w-8 mx-auto mb-2 opacity-20" />No sales history
                        </TableCell>
                      </TableRow>
                    ) : (
                      transactions?.map((tx) => {
                        const expanded = expandedTxIds.has(tx.id);
                        const hasLineItems = tx.items && tx.items.length > 0;
                        return (
                          <>
                            <TableRow key={tx.id} className={`cursor-pointer hover:bg-muted/50 ${tx.type === 'credit' ? 'bg-amber-50/30 dark:bg-amber-950/10' : ''}`} onClick={() => hasLineItems && toggleTx(tx.id)}>
                              <TableCell className="px-2">
                                {hasLineItems ? (expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />) : null}
                              </TableCell>
                              <TableCell>{formatDateTime(tx.createdAt)}</TableCell>
                              <TableCell>
                                <Badge variant={tx.type === 'credit' ? "secondary" : "outline"} className="capitalize">{tx.type}</Badge>
                              </TableCell>
                              <TableCell>
                                {tx.type === 'credit' && (
                                  <Badge variant={tx.status === 'open' ? "destructive" : "outline"} className="text-xs capitalize">
                                    {tx.status === 'open' ? 'Unpaid' : 'Paid'}
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-right font-medium">{formatCurrency(tx.totalAmount)}</TableCell>
                            </TableRow>
                            {expanded && hasLineItems && (
                              <TableRow key={`${tx.id}-items`} className="bg-muted/30">
                                <TableCell colSpan={5} className="py-0">
                                  <div className="py-2 px-4 space-y-1">
                                    <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Line Items</p>
                                    {(tx.items as TransactionItem[]).map((item) => (
                                      <div key={item.id} className="flex justify-between text-sm py-0.5">
                                        <span className="text-muted-foreground">{item.productName} × {item.quantity}</span>
                                        <span className="font-medium">{formatCurrency(item.lineTotal)}</span>
                                      </div>
                                    ))}
                                    {tx.discount > 0 && (
                                      <div className="flex justify-between text-sm text-green-600 border-t pt-1 mt-1">
                                        <span>Discount</span><span>-{formatCurrency(tx.discount)}</span>
                                      </div>
                                    )}
                                  </div>
                                </TableCell>
                              </TableRow>
                            )}
                          </>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payments Tab */}
        <TabsContent value="payments" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Payment History</CardTitle>
              <CardDescription>All payments toward udhaar.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 sm:p-6 sm:pt-0">
              <div className="border rounded-md bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Note</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments?.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                          <CreditCard className="h-8 w-8 mx-auto mb-2 opacity-20" />No payment history
                        </TableCell>
                      </TableRow>
                    ) : (
                      payments?.map((payment) => (
                        <TableRow key={payment.id}>
                          <TableCell>{formatDateTime(payment.createdAt)}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="capitalize gap-1">
                              {payment.method === "upi" ? <Smartphone className="h-3 w-3" /> : payment.method === "card" ? <CreditCard className="h-3 w-3" /> : <Banknote className="h-3 w-3" />}
                              {payment.method ?? "cash"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{payment.note || "-"}</TableCell>
                          <TableCell className="text-right font-medium text-green-600">+{formatCurrency(payment.amount)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Returns Tab */}
        <TabsContent value="returns" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Return History</CardTitle>
              <CardDescription>Items returned by this customer. Credit reduced accordingly.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 sm:p-6 sm:pt-0">
              <div className="border rounded-md bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead>Note</TableHead>
                      <TableHead className="text-right">Refund</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!returns || returns.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                          <RotateCcw className="h-8 w-8 mx-auto mb-2 opacity-20" />No returns recorded
                        </TableCell>
                      </TableRow>
                    ) : (
                      returns.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell>{formatDateTime(r.createdAt)}</TableCell>
                          <TableCell className="font-medium">{r.productName}</TableCell>
                          <TableCell>{r.quantity}</TableCell>
                          <TableCell className="text-muted-foreground">{r.note || "-"}</TableCell>
                          <TableCell className="text-right font-medium text-red-500">-{formatCurrency(r.lineTotal)}</TableCell>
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
