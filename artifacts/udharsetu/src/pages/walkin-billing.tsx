import { useState, useMemo, useRef, useEffect } from "react";
import {
  useListProducts,
  useCreateBill,
  useListTransactions,
  useGetTransaction,
  getListProductsQueryKey,
  getListTransactionsQueryKey,
} from "@workspace/api-client-react";
import type { TransactionItem } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Store,
  Banknote,
  Smartphone,
  CreditCard,
  Filter,
  Zap,
  History,
  ChevronDown,
  ChevronRight,
  Calendar,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface CartItem {
  productId: number;
  name: string;
  price: number;
  quantity: number;
}

// ─── Receipts History Tab ────────────────────────────────────────────────────

function ReceiptsHistory() {
  const [expanded, setExpanded] = useState<number | null>(null);

  const { data: allCash, isLoading } = useListTransactions(
    { type: "cash", limit: 200 },
    { query: { queryKey: getListTransactionsQueryKey({ type: "cash", limit: 200 }) } }
  );

  // Only show true walk-in bills — those with no linked customer
  const transactions = allCash?.filter((tx) => tx.customerId == null);

  const { data: txDetail, isLoading: isLoadingDetail } = useGetTransaction(
    expanded ?? 0,
    { query: { enabled: expanded !== null } }
  );

  const paymentIcon = (method: string | null | undefined) => {
    if (method === "upi") return <Smartphone className="h-3 w-3" />;
    if (method === "card") return <CreditCard className="h-3 w-3" />;
    return <Banknote className="h-3 w-3" />;
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return (
      d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) +
      " " +
      d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-3 p-4">
        {[...Array(6)].map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </div>
    );
  }

  if (!transactions || transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
        <History className="h-12 w-12 mb-4 opacity-20" />
        <p className="font-medium">No walk-in bills yet</p>
        <p className="text-xs mt-1">Bills created here will appear in this list</p>
      </div>
    );
  }

  return (
    <div className="divide-y">
      {transactions.map((tx) => {
        const isOpen = expanded === tx.id;
        return (
          <div key={tx.id}>
            <div
              className="flex items-center gap-3 p-4 hover:bg-muted/30 cursor-pointer transition-colors"
              onClick={() => setExpanded(isOpen ? null : tx.id)}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm">Bill #{tx.id}</span>
                  <Badge variant="outline" className="text-xs gap-1 capitalize">
                    {paymentIcon(tx.paymentMethod)}
                    {tx.paymentMethod ?? "cash"}
                  </Badge>
                  {tx.itemsCount != null && (
                    <span className="text-xs text-muted-foreground">
                      {tx.itemsCount} item{tx.itemsCount !== 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                  <Calendar className="h-3 w-3" />
                  {formatDate(tx.createdAt)}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-bold text-primary">{formatCurrency(tx.totalAmount)}</div>
                {tx.discount > 0 && (
                  <div className="text-xs text-green-600">-{formatCurrency(tx.discount)} off</div>
                )}
              </div>
              <div className="text-muted-foreground">
                {isOpen ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </div>
            </div>

            {isOpen && (
              <div className="bg-muted/20 border-t px-4 pb-4 pt-3">
                {isLoadingDetail ? (
                  <div className="space-y-2">
                    {[...Array(3)].map((_, i) => (
                      <Skeleton key={i} className="h-8 rounded" />
                    ))}
                  </div>
                ) : txDetail?.items?.length ? (
                  <div className="rounded-lg border divide-y bg-background">
                    {txDetail.items.map((item: TransactionItem) => (
                      <div
                        key={item.id}
                        className="flex justify-between items-center px-3 py-2 text-sm"
                      >
                        <div>
                          <span className="font-medium">{item.productName}</span>
                          <span className="text-muted-foreground ml-2">× {item.quantity}</span>
                        </div>
                        <span className="font-medium">{formatCurrency(item.lineTotal)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between items-center px-3 py-2 text-sm font-bold border-t bg-muted/30">
                      <span>Total</span>
                      <span className="text-primary">{formatCurrency(tx.totalAmount)}</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No item details available</p>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── New Bill Form ────────────────────────────────────────────────────────────

function NewBillForm() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("__all__");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "card">("cash");
  const [discount, setDiscount] = useState<number>(0);
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastSale, setLastSale] = useState<any>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const { data: products, isLoading: isLoadingProducts } = useListProducts({
    q: searchQuery,
    category: categoryFilter === "__all__" ? undefined : categoryFilter,
  });
  const { data: allProducts } = useListProducts({});
  const categories = useMemo(() => {
    const cats = new Set<string>();
    allProducts?.forEach((p) => {
      if (p.category) cats.add(p.category);
    });
    return Array.from(cats).sort();
  }, [allProducts]);

  const createBill = useCreateBill();

  const handleAddToCart = (product: any) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        { productId: product.id, name: product.name, price: product.price, quantity: 1 },
      ];
    });
  };

  const updateQuantity = (productId: number, delta: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.max(1, item.quantity + delta) }
          : item
      )
    );
  };

  const removeFromCart = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );
  const total = Math.max(0, subtotal - discount);

  const handleCompleteSale = () => {
    if (cart.length === 0) return;
    createBill.mutate(
      {
        data: {
          items: cart.map((item) => ({ productId: item.productId, quantity: item.quantity })),
          type: "cash",
          paymentMethod,
          customerId: null,
          discount: discount > 0 ? discount : undefined,
        },
      },
      {
        onSuccess: (data) => {
          toast({ title: "Walk-in sale recorded!" });
          setLastSale({ ...data, cartItems: [...cart], paymentMethod, discount });
          setShowReceipt(true);
          setCart([]);
          setDiscount(0);
          setSearchQuery("");
          queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
          queryClient.invalidateQueries({
            queryKey: getListTransactionsQueryKey({ type: "cash", limit: 200 }),
          });
        },
        onError: (err: any) => {
          toast({
            title: "Sale failed",
            description: err?.error || "Unknown error",
            variant: "destructive",
          });
        },
      }
    );
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" && document.activeElement === searchInputRef.current) {
        if (products && products.length > 0) {
          handleAddToCart(products[0]);
          setSearchQuery("");
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [products]);

  return (
    <>
      <div className="h-full flex gap-4">
        {/* Left Pane - Products */}
        <div className="flex-1 flex flex-col bg-card/60 backdrop-blur-xl rounded-2xl border border-white/20 shadow-2xl overflow-hidden">
          <div className="p-4 border-b border-white/10 bg-muted/40 space-y-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                placeholder="Search products... (Enter to add first match)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 bg-background"
              />
            </div>
            {categories.length > 0 && (
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="h-8 text-xs bg-background w-44">
                    <SelectValue placeholder="All categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All categories</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {categoryFilter !== "__all__" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => setCategoryFilter("__all__")}
                  >
                    Clear
                  </Button>
                )}
              </div>
            )}
          </div>
          <ScrollArea className="flex-1 p-4">
            {isLoadingProducts ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {[...Array(8)].map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-lg" />
                ))}
              </div>
            ) : products?.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground py-12">
                <ShoppingCart className="h-12 w-12 mb-4 opacity-20" />
                <p>No products found</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {products?.map((product) => (
                  <div
                    key={product.id}
                    onClick={() => handleAddToCart(product)}
                    className="group cursor-pointer rounded-lg border bg-background p-4 hover:border-primary hover:shadow-md transition-all active:scale-[0.98]"
                  >
                    <div className="font-medium line-clamp-2 min-h-[2.5rem] mb-2 group-hover:text-primary transition-colors">
                      {product.name}
                    </div>
                    <div className="flex items-center justify-between mt-auto">
                      <span className="font-bold">{formatCurrency(product.price)}</span>
                      <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-md">
                        Stock: {product.stock}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Right Pane - Cart */}
        <div className="w-[380px] flex flex-col bg-card/60 backdrop-blur-xl rounded-2xl border border-white/20 shadow-2xl overflow-hidden">
          <div className="p-4 border-b border-white/10 bg-muted/40">
            <p className="text-xs font-medium text-muted-foreground mb-2">Payment Method</p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={paymentMethod === "cash" ? "default" : "outline"}
                size="sm"
                className="flex-1"
                onClick={() => setPaymentMethod("cash")}
              >
                <Banknote className="mr-1 h-4 w-4" /> Cash
              </Button>
              <Button
                type="button"
                variant={paymentMethod === "upi" ? "default" : "outline"}
                size="sm"
                className="flex-1"
                onClick={() => setPaymentMethod("upi")}
              >
                <Smartphone className="mr-1 h-4 w-4" /> UPI
              </Button>
              <Button
                type="button"
                variant={paymentMethod === "card" ? "default" : "outline"}
                size="sm"
                className="flex-1"
                onClick={() => setPaymentMethod("card")}
              >
                <CreditCard className="mr-1 h-4 w-4" /> Card
              </Button>
            </div>
          </div>

          <ScrollArea className="flex-1 p-0">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground py-20">
                <ShoppingCart className="h-12 w-12 mb-4 opacity-20" />
                <p>Cart is empty</p>
                <p className="text-xs mt-1">Click a product to add</p>
              </div>
            ) : (
              <div className="divide-y">
                {cart.map((item) => (
                  <div key={item.productId} className="p-4 hover:bg-muted/30 transition-colors">
                    <div className="flex justify-between mb-2">
                      <span className="font-medium line-clamp-1">{item.name}</span>
                      <span className="font-bold ml-2">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{formatCurrency(item.price)} each</span>
                      <div className="flex items-center gap-2 bg-background border rounded-md p-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => updateQuantity(item.productId, -1)}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-8 text-center font-medium">{item.quantity}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => updateQuantity(item.productId, 1)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                        <Separator orientation="vertical" className="h-4" />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-destructive hover:text-destructive"
                          onClick={() => removeFromCart(item.productId)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>

          <div className="p-4 border-t bg-muted/10 space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm items-center">
                <span className="text-muted-foreground">Discount</span>
                <div className="flex items-center gap-1 w-24">
                  <span className="text-muted-foreground">₹</span>
                  <Input
                    type="number"
                    min="0"
                    value={discount || ""}
                    onChange={(e) => setDiscount(Number(e.target.value))}
                    className="h-7 text-right"
                  />
                </div>
              </div>
              <Separator className="my-2" />
              <div className="flex justify-between items-center">
                <span className="font-bold text-lg">Total</span>
                <span className="font-bold text-2xl text-primary">{formatCurrency(total)}</span>
              </div>
            </div>
            <Button
              className="w-full h-12 text-lg"
              size="lg"
              onClick={handleCompleteSale}
              disabled={cart.length === 0 || createBill.isPending}
            >
              {createBill.isPending ? "Processing..." : "Complete Sale"}
            </Button>
          </div>
        </div>
      </div>

      {/* Receipt Modal */}
      <Dialog open={showReceipt} onOpenChange={setShowReceipt}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 justify-center text-xl">
              <Store className="h-6 w-6 text-primary" />
              Walk-in Sale Receipt
            </DialogTitle>
          </DialogHeader>
          {lastSale && (
            <div className="space-y-4">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Bill #{lastSale.id}</span>
                <Badge variant="outline" className="capitalize gap-1">
                  {lastSale.paymentMethod === "upi" ? (
                    <Smartphone className="h-3 w-3" />
                  ) : lastSale.paymentMethod === "card" ? (
                    <CreditCard className="h-3 w-3" />
                  ) : (
                    <Banknote className="h-3 w-3" />
                  )}
                  {lastSale.paymentMethod}
                </Badge>
              </div>
              <div className="border rounded-md divide-y">
                {lastSale.cartItems?.map((item: CartItem) => (
                  <div
                    key={item.productId}
                    className="flex justify-between items-center px-3 py-2 text-sm"
                  >
                    <span>
                      {item.name} × {item.quantity}
                    </span>
                    <span className="font-medium">
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              {lastSale.discount > 0 && (
                <div className="flex justify-between text-sm text-green-600">
                  <span>Discount</span>
                  <span>-{formatCurrency(lastSale.discount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-lg pt-2 border-t">
                <span>Total Paid</span>
                <span className="text-primary">{formatCurrency(lastSale.totalAmount)}</span>
              </div>
              <Button className="w-full" variant="outline" onClick={() => setShowReceipt(false)}>
                Done
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function WalkinBilling() {
  return (
    <div
      className="flex flex-col gap-4 relative z-10 w-full max-w-[1280px] mx-auto p-4 lg:p-0"
      style={{ height: "calc(100vh - 8rem)" }}
    >
      {/* Header */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <Zap className="h-5 w-5 text-primary" />
          <h1 className="text-xl font-bold">Walk-in Bills</h1>
        </div>
        <Badge variant="outline" className="text-xs">
          Cash only · No customer required
        </Badge>
      </div>

      <Tabs defaultValue="new" className="flex flex-col flex-1 min-h-0">
        <TabsList className="w-fit shrink-0">
          <TabsTrigger value="new" className="gap-2">
            <ShoppingCart className="h-4 w-4" /> New Bill
          </TabsTrigger>
          <TabsTrigger value="receipts" className="gap-2">
            <History className="h-4 w-4" /> Saved Receipts
          </TabsTrigger>
        </TabsList>

        <TabsContent value="new" className="flex-1 min-h-0 mt-2">
          <NewBillForm />
        </TabsContent>

        <TabsContent value="receipts" className="flex-1 min-h-0 mt-2">
          <div className="h-full bg-card/60 backdrop-blur-xl rounded-2xl border border-white/20 shadow-2xl overflow-hidden flex flex-col">
            <div className="p-4 border-b border-white/10 bg-muted/40 shrink-0">
              <h2 className="font-semibold">All Walk-in Receipts</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Click any bill to view itemized details
              </p>
            </div>
            <ScrollArea className="flex-1">
              <ReceiptsHistory />
            </ScrollArea>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
