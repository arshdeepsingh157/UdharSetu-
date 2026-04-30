import { useState } from "react";
import { usePortalLookup, getPortalLookupQueryKey } from "@workspace/api-client-react";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { Store, Search, ArrowLeft, History, CreditCard } from "lucide-react";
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

export default function Portal() {
  const [phoneInput, setPhoneInput] = useState("");
  const [activePhone, setActivePhone] = useState("");

  const { data, isLoading, isError, error } = usePortalLookup(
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

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      <header className="bg-primary text-primary-foreground py-6 shadow-md">
        <div className="container max-w-3xl mx-auto px-4 flex items-center justify-center gap-2">
          <Store className="h-8 w-8" />
          <h1 className="text-2xl font-bold">UdharSetu Portal</h1>
        </div>
      </header>

      <main className="flex-1 container max-w-3xl mx-auto px-4 py-8">
        {!activePhone ? (
          <div className="max-w-md mx-auto space-y-6 mt-12">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-bold tracking-tight">Check Your Balance</h2>
              <p className="text-muted-foreground">
                Enter your registered phone number to view your outstanding udhaar and recent transactions.
              </p>
            </div>

            <Card>
              <CardContent className="pt-6">
                <form onSubmit={handleSearch} className="space-y-4">
                  <div className="space-y-2">
                    <Input
                      type="tel"
                      placeholder="e.g. 9876543210"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      className="text-lg py-6"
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
            <Button variant="ghost" onClick={handleReset} className="-ml-3 mb-2 text-muted-foreground">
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
                  <Button variant="outline" onClick={handleReset}>Try another number</Button>
                </CardContent>
              </Card>
            )}

            {data && (
              <>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                  <div>
                    <h2 className="text-2xl font-bold">{data.customer.name}</h2>
                    <p className="text-muted-foreground">{data.customer.phone}</p>
                  </div>
                </div>

                <Card className={data.customer.totalCredit > 0 ? "border-destructive/50 shadow-md" : "shadow-md"}>
                  <CardHeader className="pb-2 bg-muted/20 border-b">
                    <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                      Current Outstanding
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6 pb-6">
                    <div className={`text-4xl sm:text-5xl font-bold ${data.customer.totalCredit > 0 ? 'text-destructive' : 'text-green-600'}`}>
                      {formatCurrency(data.customer.totalCredit)}
                    </div>
                    {data.customer.totalCredit > 0 ? (
                      <p className="text-sm text-destructive/80 mt-2">
                        Please settle your pending dues at the shop.
                      </p>
                    ) : (
                      <p className="text-sm text-green-600/80 mt-2">
                        You have no pending dues.
                      </p>
                    )}
                  </CardContent>
                </Card>

                <Tabs defaultValue="transactions" className="w-full">
                  <TabsList className="w-full grid grid-cols-2">
                    <TabsTrigger value="transactions">Sales History</TabsTrigger>
                    <TabsTrigger value="payments">Payments History</TabsTrigger>
                  </TabsList>
                  <TabsContent value="transactions" className="mt-4">
                    <Card>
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
                                  <TableRow key={tx.id}>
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
                </Tabs>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
