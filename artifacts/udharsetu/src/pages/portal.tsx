import { useState } from "react";
import { usePortalLookup, usePortalPay, getPortalLookupQueryKey } from "@workspace/api-client-react";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { Store, Search, ArrowLeft, History, CreditCard, Banknote, Smartphone, CheckCircle2, ExternalLink, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useQueryClient } from "@tanstack/react-query";

export default function Portal() {
  const [phoneInput, setPhoneInput] = useState("");
  const [activePhone, setActivePhone] = useState("");
  const [showPayDialog, setShowPayDialog] = useState(false);
  const [payMethod, setPayMethod] = useState<"upi" | "card">("upi");
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payStep, setPayStep] = useState<"form" | "upi-open" | "success">("form");
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error, refetch } = usePortalLookup(
    { phone: activePhone },
    {
      query: {
        enabled: !!activePhone && activePhone.length >= 10,
        retry: false,
        queryKey: getPortalLookupQueryKey({ phone: activePhone }),
      },
    }
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (phoneInput.trim().length >= 10) {
      setActivePhone(phoneInput.trim());
    }
  };

  const handleReset = () => {
    setActivePhone("");
    setPhoneInput("");
  };

  const submitPayment = usePortalPay();

  const openPayDialog = () => {
    setPayAmount(data?.customer.totalCredit || 0);
    setPayMethod("upi");
    setPayStep("form");
    setShowPayDialog(true);
  };

  const upiId = import.meta.env.VITE_SHOP_UPI_ID || "shopupi@upi";
  const shopName = import.meta.env.VITE_SHOP_NAME || "UdharSetu Shop";

  const handleUpiOpen = () => {
    const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(shopName)}&am=${payAmount}&cu=INR`;
    window.open(upiLink, "_blank");
    setPayStep("upi-open");
  };

  const handleConfirmPayment = () => {
    submitPayment.mutate(
      { data: { phone: activePhone, amount: payAmount, method: payMethod } },
      {
        onSuccess: () => {
          setPayStep("success");
          queryClient.invalidateQueries({ queryKey: getPortalLookupQueryKey({ phone: activePhone }) });
          refetch();
        },
      }
    );
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundImage: "url('/BG.jpeg')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundAttachment: "fixed",
      }}
    >
      {/* Dark overlay */}
      <div className="absolute inset-0 bg-black/55 pointer-events-none" style={{ zIndex: 0 }} />
      <header className="bg-primary/90 backdrop-blur-sm text-primary-foreground py-6 shadow-md relative" style={{ zIndex: 1 }}>
        <div className="container max-w-3xl mx-auto px-4 flex items-center justify-center gap-2">
          <Store className="h-8 w-8" />
          <h1 className="text-2xl font-bold">UdharSetu Portal</h1>
        </div>
      </header>

      <main className="flex-1 container max-w-3xl mx-auto px-4 py-8 relative" style={{ zIndex: 1 }}>
        {!activePhone ? (
          <div className="max-w-md mx-auto space-y-6 mt-12">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-bold tracking-tight text-white">Check Your Balance</h2>
              <p className="text-white/75">
                Enter your registered phone number to view your outstanding udhaar and recent transactions.
              </p>
            </div>

            <Card className="bg-white/15 border-white/25 backdrop-blur-md">
              <CardContent className="pt-6">
                <form onSubmit={handleSearch} className="space-y-4">
                  <div className="space-y-2">
                    <Input
                      type="tel"
                      placeholder="e.g. 9876543210"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      className="text-lg py-6 bg-white/90 text-foreground placeholder:text-muted-foreground"
                      autoFocus
                    />
                  </div>
                  <Button type="submit" className="w-full text-lg h-12" disabled={phoneInput.trim().length < 10}>
                    <Search className="w-5 h-5 mr-2" /> Lookup Details
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="space-y-6">
            <Button variant="ghost" onClick={handleReset} className="-ml-3 mb-2 text-white/80 hover:text-white hover:bg-white/20">
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to Search
            </Button>

            {isLoading && (
              <div className="flex flex-col items-center justify-center py-20">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4"></div>
                <p className="text-muted-foreground">Fetching your details...</p>
              </div>
            )}

            {isError && (
              <Card className="border-destructive/50 bg-destructive/5">
                <CardContent className="pt-6 flex flex-col items-center text-center space-y-2">
                  <div className="bg-destructive/10 p-3 rounded-full text-destructive mb-2">
                    <Search className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-semibold text-destructive">Record Not Found</h3>
                  <p className="text-sm text-destructive/80 mb-4">
                    {((error as any)?.error) || "We couldn't find a customer with this phone number."}
                  </p>
                  <Button variant="outline" onClick={handleReset} className="text-white">Try another number</Button>
                </CardContent>
              </Card>
            )}

            {data && (
              <>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 pt-2">
                  <div>
                    <h2 className="text-3xl font-bold text-white drop-shadow-md">{data.customer.name}</h2>
                    <p className="text-white/90 text-lg font-medium drop-shadow-md">{data.customer.phone}</p>
                  </div>
                </div>

                <Card className={data.customer.totalCredit > 0 ? "border-destructive/50 shadow-xl bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md" : "shadow-xl bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md"}>
                  <CardHeader className="pb-2 bg-muted/30 border-b">
                    <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                      Current Outstanding
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6 pb-6">
                    <div className={`text-4xl sm:text-5xl font-bold ${data.customer.totalCredit > 0 ? 'text-destructive' : 'text-green-600'}`}>
                      {formatCurrency(data.customer.totalCredit)}
                    </div>
                    {data.customer.totalCredit > 0 ? (
                      <>
                        <p className="text-sm text-destructive/80 mt-2">
                          Please settle your pending dues at the shop.
                        </p>
                        <div className="flex flex-wrap gap-3 mt-4">
                          <Button onClick={openPayDialog}>
                            <CreditCard className="mr-2 h-4 w-4" /> Pay Online
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => {
                              const text = encodeURIComponent(
                                `Hi, I have an outstanding balance of ₹${data.customer.totalCredit.toFixed(2)} at ${shopName}. Please find my payment details.`
                              );
                              window.open(`https://wa.me/?text=${text}`, "_blank");
                            }}
                          >
                            <Share2 className="mr-2 h-4 w-4" /> Share on WhatsApp
                          </Button>
                        </div>
                      </>
                    ) : (
                      <p className="text-sm text-green-600/80 mt-2">
                        You have no pending dues.
                      </p>
                    )}
                  </CardContent>
                </Card>

                <Tabs defaultValue="transactions" className="w-full">
                  <TabsList className="w-full grid grid-cols-3 bg-white/20 dark:bg-zinc-900/40 backdrop-blur-md p-1 border-white/10">
                    <TabsTrigger value="transactions" className="data-[state=active]:bg-white data-[state=active]:text-black dark:data-[state=active]:bg-zinc-800 dark:data-[state=active]:text-white">Sales History</TabsTrigger>
                    <TabsTrigger value="payments" className="data-[state=active]:bg-white data-[state=active]:text-black dark:data-[state=active]:bg-zinc-800 dark:data-[state=active]:text-white">Payments</TabsTrigger>
                    <TabsTrigger value="returns" className="data-[state=active]:bg-white data-[state=active]:text-black dark:data-[state=active]:bg-zinc-800 dark:data-[state=active]:text-white">Returns</TabsTrigger>
                  </TabsList>
                  <TabsContent value="transactions" className="mt-4">
                    <Card className="bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md shadow-xl">
                      <CardHeader>
                        <CardTitle>Recent Purchases</CardTitle>
                        <CardDescription>Your latest transactions at the shop.</CardDescription>
                      </CardHeader>
                      <CardContent className="p-0 sm:p-6 sm:pt-0">
                        <div className="border rounded-md bg-card overflow-hidden">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-muted/50">
                                <TableHead>Date</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead className="text-right">Amount</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {data.transactions.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={3} className="h-32 text-center text-muted-foreground">
                                    <History className="h-8 w-8 mx-auto mb-2 opacity-20" />
                                    No recent purchases
                                  </TableCell>
                                </TableRow>
                              ) : (
                                data.transactions.map((tx) => (
                                  <>
                                    <TableRow key={tx.id} className={tx.type === 'credit' ? 'bg-amber-50/30 dark:bg-amber-950/10' : ''}>
                                      <TableCell className="whitespace-nowrap">{formatDateTime(tx.createdAt)}</TableCell>
                                      <TableCell>
                                        <Badge variant={tx.type === 'credit' ? "secondary" : "outline"} className="capitalize">
                                          {tx.type}
                                        </Badge>
                                      </TableCell>
                                      <TableCell className="text-right font-medium">
                                        {formatCurrency(tx.totalAmount)}
                                      </TableCell>
                                    </TableRow>
                                    {tx.items && tx.items.length > 0 && (
                                      <TableRow key={`${tx.id}-items`} className="bg-muted/20">
                                        <TableCell colSpan={3} className="py-1 px-6">
                                          <div className="space-y-0.5">
                                            {tx.items.map((item) => (
                                              <div key={item.id} className="flex justify-between text-xs text-muted-foreground">
                                                <span>{item.productName} × {item.quantity}</span>
                                                <span>{formatCurrency(item.lineTotal)}</span>
                                              </div>
                                            ))}
                                          </div>
                                        </TableCell>
                                      </TableRow>
                                    )}
                                  </>
                                ))
                              )}
                            </TableBody>
                          </Table>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>
                  
                  <TabsContent value="payments" className="mt-4">
                    <Card className="bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md shadow-xl">
                      <CardHeader>
                        <CardTitle>Payments Made</CardTitle>
                        <CardDescription>Your recent udhaar payments.</CardDescription>
                      </CardHeader>
                      <CardContent className="p-0 sm:p-6 sm:pt-0">
                        <div className="border rounded-md bg-card overflow-hidden">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-muted/50">
                                <TableHead>Date</TableHead>
                                <TableHead>Note</TableHead>
                                <TableHead className="text-right">Amount</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {data.payments.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={3} className="h-32 text-center text-muted-foreground">
                                    <CreditCard className="h-8 w-8 mx-auto mb-2 opacity-20" />
                                    No payment history found
                                  </TableCell>
                                </TableRow>
                              ) : (
                                data.payments.map((payment) => (
                                  <TableRow key={payment.id}>
                                    <TableCell className="whitespace-nowrap">{formatDateTime(payment.createdAt)}</TableCell>
                                    <TableCell className="text-muted-foreground">{payment.note || "-"}</TableCell>
                                    <TableCell className="text-right font-medium text-green-600">
                                      {formatCurrency(payment.amount)}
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

                  {/* Returns Tab */}
                  <TabsContent value="returns" className="mt-4">
                    <Card className="bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md shadow-xl">
                      <CardHeader>
                        <CardTitle>Return History</CardTitle>
                        <CardDescription>Items you have returned.</CardDescription>
                      </CardHeader>
                      <CardContent className="p-0 sm:p-6 sm:pt-0">
                        <div className="border rounded-md bg-card overflow-hidden">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-muted/50">
                                <TableHead>Date</TableHead>
                                <TableHead>Product</TableHead>
                                <TableHead>Qty</TableHead>
                                <TableHead className="text-right">Refund</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {!data.returns || data.returns.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                                    No returns recorded
                                  </TableCell>
                                </TableRow>
                              ) : (
                                data.returns.map((r) => (
                                  <TableRow key={r.id}>
                                    <TableCell className="whitespace-nowrap">{formatDateTime(r.createdAt)}</TableCell>
                                    <TableCell>{r.productName}</TableCell>
                                    <TableCell>{r.quantity}</TableCell>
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
              </>
            )}
          </div>
        )}
      </main>

      {/* Pay Online Dialog */}
      <Dialog open={showPayDialog} onOpenChange={(open) => { setShowPayDialog(open); if (!open) setPayStep("form"); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" />
              Pay Outstanding Amount
            </DialogTitle>
            <DialogDescription>
              Settle your dues online via UPI or Card
            </DialogDescription>
          </DialogHeader>

          {payStep === "form" && (
            <div className="space-y-5 py-2">
              <div className="space-y-2">
                <Label>Amount to Pay (₹)</Label>
                <Input
                  type="number"
                  min={1}
                  max={data?.customer.totalCredit || 0}
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="text-lg font-semibold"
                />
                <p className="text-xs text-muted-foreground">
                  Outstanding: {formatCurrency(data?.customer.totalCredit || 0)}
                </p>
              </div>

              <div className="space-y-2">
                <Label>Payment Method</Label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPayMethod("upi")}
                    className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all ${payMethod === "upi" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                  >
                    <Smartphone className={`h-6 w-6 ${payMethod === "upi" ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="text-sm font-medium">UPI</span>
                    <span className="text-xs text-muted-foreground">GPay, PhonePe, Paytm</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayMethod("card")}
                    className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all ${payMethod === "card" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                  >
                    <CreditCard className={`h-6 w-6 ${payMethod === "card" ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="text-sm font-medium">Card</span>
                    <span className="text-xs text-muted-foreground">Debit / Credit</span>
                  </button>
                </div>
              </div>

              {payMethod === "upi" ? (
                <div className="space-y-3">
                  <div className="rounded-lg bg-muted/50 border p-4 text-center space-y-1">
                    <p className="text-xs text-muted-foreground">Pay to UPI ID</p>
                    <p className="font-mono font-semibold text-sm">{upiId}</p>
                    <p className="text-xs text-muted-foreground">{shopName}</p>
                  </div>
                  <Button
                    className="w-full"
                    onClick={handleUpiOpen}
                    disabled={!payAmount || payAmount <= 0}
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Open in UPI App — {formatCurrency(payAmount)}
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-lg bg-muted/50 border p-4 text-center space-y-1">
                    <Banknote className="h-6 w-6 mx-auto text-muted-foreground mb-1" />
                    <p className="text-sm text-muted-foreground">
                      Please share your card payment reference or transaction ID with the shop after payment.
                    </p>
                  </div>
                  <Button
                    className="w-full"
                    onClick={handleConfirmPayment}
                    disabled={!payAmount || payAmount <= 0 || submitPayment.isPending}
                  >
                    {submitPayment.isPending ? "Recording..." : `Confirm Card Payment — ${formatCurrency(payAmount)}`}
                  </Button>
                </div>
              )}

              {submitPayment.isError && (
                <p className="text-sm text-destructive text-center">
                  {(submitPayment.error as any)?.error || "Payment failed. Please try again."}
                </p>
              )}
            </div>
          )}

          {payStep === "upi-open" && (
            <div className="space-y-5 py-2 text-center">
              <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl p-5 space-y-2">
                <Smartphone className="h-8 w-8 mx-auto text-blue-500" />
                <p className="font-semibold">Complete payment in your UPI app</p>
                <p className="text-sm text-muted-foreground">
                  Pay <span className="font-bold text-foreground">{formatCurrency(payAmount)}</span> to <span className="font-mono font-medium">{upiId}</span>
                </p>
              </div>
              <p className="text-sm text-muted-foreground">Once your UPI payment is done, click below to confirm.</p>
              <div className="flex flex-col gap-2">
                <Button
                  onClick={handleConfirmPayment}
                  disabled={submitPayment.isPending}
                >
                  {submitPayment.isPending ? "Recording..." : "I've Completed the Payment"}
                </Button>
                <Button variant="ghost" onClick={() => setPayStep("form")}>
                  Go Back
                </Button>
              </div>
              {submitPayment.isError && (
                <p className="text-sm text-destructive">
                  {(submitPayment.error as any)?.error || "Could not record payment. Please try again."}
                </p>
              )}
            </div>
          )}

          {payStep === "success" && (
            <div className="py-6 text-center space-y-4">
              <CheckCircle2 className="h-16 w-16 mx-auto text-green-500" />
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-green-600">Payment Recorded!</h3>
                <p className="text-muted-foreground text-sm">
                  {formatCurrency(payAmount)} paid via {payMethod.toUpperCase()} has been recorded.
                </p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-sm">
                <p className="text-muted-foreground">New Outstanding Balance</p>
                <p className="text-2xl font-bold text-destructive">
                  {formatCurrency(Math.max(0, (data?.customer.totalCredit || 0) - payAmount))}
                </p>
              </div>
              <Button className="w-full" onClick={() => setShowPayDialog(false)}>
                Done
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
