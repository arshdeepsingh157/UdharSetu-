import { useState, useMemo, useRef, useEffect } from "react";
import {
  useListProducts,
  useListCustomers,
  useCreateBill,
  useCreateCustomer,
  getListProductsQueryKey,
  getListCustomersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Receipt,
  UserPlus,
  Store,
  Banknote,
  Smartphone,
  CreditCard,
  Printer,
  Filter,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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

interface CartItem {
  productId: number;
  name: string;
  price: number;
  quantity: number;
}

export default function Billing() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("__all__");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [type, setType] = useState<"cash" | "credit">("cash");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "card">("cash");
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [discount, setDiscount] = useState<number>(0);
  const [customerSearch, setCustomerSearch] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastSale, setLastSale] = useState<any>(null);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");

  const searchInputRef = useRef<HTMLInputElement>(null);

  const { data: products, isLoading: isLoadingProducts } = useListProducts({
    q: searchQuery,
    category: categoryFilter === "__all__" ? undefined : categoryFilter,
  });
  // Fetch all products (no filter) just to derive category list
  const { data: allProducts } = useListProducts({});
  const categories = useMemo(() => {
    const cats = new Set<string>();
    allProducts?.forEach((p) => { if (p.category) cats.add(p.category); });
    return Array.from(cats).sort();
  }, [allProducts]);

  const { data: customers, isLoading: isLoadingCustomers } = useListCustomers(
    { q: customerSearch },
    {
      query: {
        enabled: type === "credit",
        queryKey: getListCustomersQueryKey({ q: customerSearch }),
      },
    },
  );

  const createBill = useCreateBill();
  const createCustomer = useCreateCustomer();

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
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          quantity: 1,
        },
      ];
    });
  };

  const updateQuantity = (productId: number, delta: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId === productId) {
          const newQty = item.quantity + delta;
          return { ...item, quantity: Math.max(1, newQty) };
        }
        return item;
      })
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
    if (type === "credit" && !customerId) {
      toast({
        title: "Customer required",
        description: "Please select a customer for credit sales.",
        variant: "destructive",
      });
      return;
    }

    createBill.mutate(
      {
        data: {
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
          type,
          paymentMethod: type === "cash" ? paymentMethod : undefined,
          customerId: type === "credit" ? customerId : null,
          discount: discount > 0 ? discount : undefined,
        },
      },
      {
        onSuccess: (data) => {
          toast({ title: "Sale completed successfully!" });
          setLastSale({ ...data, cartItems: [...cart], paymentMethod: type === "cash" ? paymentMethod : null });
          setShowReceipt(true);
          setCart([]);
          setDiscount(0);
          setSearchQuery("");
          setCustomerSearch("");
          queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Sale failed",
            description: err?.error || "Unknown error occurred",
            variant: "destructive",
          });
        },
      }
    );
  };

  const handleCreateCustomer = () => {
    if (!newCustomerName || !newCustomerPhone) return;
    createCustomer.mutate(
      {
        data: {
          name: newCustomerName,
          phone: newCustomerPhone,
        },
      },
      {
        onSuccess: (customer) => {
          toast({ title: "Customer created successfully" });
          setCustomerId(customer.id);
          setCustomerSearch(customer.name);
          setShowNewCustomer(false);
          setNewCustomerName("");
          setNewCustomerPhone("");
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
    <div className="h-[calc(100vh-8rem)] flex gap-4 relative z-10 w-full max-w-[1280px] mx-auto p-4 lg:p-0">
      {/* Left Pane - Products */}
      <div className="flex-1 flex flex-col bg-card/60 backdrop-blur-xl rounded-2xl border border-white/20 shadow-2xl overflow-hidden">
        <div className="p-4 border-b border-white/10 bg-muted/40 space-y-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              placeholder="Search products... (Press Enter to add first match)"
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
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {categoryFilter !== "__all__" && (
                <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setCategoryFilter("__all__")}>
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
              <PackageIcon className="h-12 w-12 mb-4 opacity-20" />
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
      <div className="w-[400px] flex flex-col bg-card/60 backdrop-blur-xl rounded-2xl border border-white/20 shadow-2xl overflow-hidden">
        <div className="p-4 border-b border-white/10 bg-muted/40">
          <ToggleGroup
            type="single"
            value={type}
            onValueChange={(val: string) => {
              if (val) setType(val as "cash" | "credit");
            }}
            className="w-full"
          >
            <ToggleGroupItem value="cash" className="flex-1 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
              Cash Sale
            </ToggleGroupItem>
            <ToggleGroupItem value="credit" className="flex-1 data-[state=on]:bg-secondary data-[state=on]:text-secondary-foreground">
              Credit (Udhaar)
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        {type === "cash" && (
          <div className="px-4 pb-3 border-b bg-muted/10">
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
        )}

        {type === "credit" && (
          <div className="p-4 border-b space-y-3 bg-secondary/5">
            <div className="flex items-center justify-between">
              <Label className="text-muted-foreground font-semibold">Select Customer</Label>
              <Button variant="ghost" size="sm" className="h-8 text-secondary" onClick={() => setShowNewCustomer(true)}>
                <UserPlus className="h-4 w-4 mr-1" /> New
              </Button>
            </div>
            {customerId && !searchQuery ? (
              <div className="flex items-center justify-between bg-background border p-2 rounded-md">
                <span className="font-medium">{customers?.find((c) => c.id === customerId)?.name || 'Selected Customer'}</span>
                <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => { setCustomerId(null); setCustomerSearch(""); }}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search name or phone..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="pl-9 bg-background"
                />
                {customerSearch && customers && customers.length > 0 && !customerId && (
                  <div className="absolute z-10 w-full mt-1 bg-popover border rounded-md shadow-lg overflow-hidden">
                    {customers.slice(0, 5).map((customer) => (
                      <div
                        key={customer.id}
                        className="px-4 py-2 hover:bg-muted cursor-pointer flex justify-between items-center"
                        onClick={() => {
                          setCustomerId(customer.id);
                          setCustomerSearch("");
                        }}
                      >
                        <span className="font-medium">{customer.name}</span>
                        <span className="text-xs text-muted-foreground">{customer.phone}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <ScrollArea className="flex-1 p-0">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground py-20">
              <ShoppingCart className="h-12 w-12 mb-4 opacity-20" />
              <p>Cart is empty</p>
            </div>
          ) : (
            <div className="divide-y">
              {cart.map((item) => (
                <div key={item.productId} className="p-4 hover:bg-muted/30 transition-colors">
                  <div className="flex justify-between mb-2">
                    <span className="font-medium line-clamp-1">{item.name}</span>
                    <span className="font-bold ml-2">{formatCurrency(item.price * item.quantity)}</span>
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
            disabled={cart.length === 0 || createBill.isPending || (type === "credit" && !customerId)}
            variant={type === "credit" ? "secondary" : "default"}
          >
            {createBill.isPending ? "Processing..." : "Complete Sale"}
          </Button>
        </div>
      </div>

      {/* Receipt Modal */}
      <Dialog open={showReceipt} onOpenChange={setShowReceipt}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 justify-center text-xl">
              <Store className="h-6 w-6 text-primary" />
              UdharSetu Receipt
            </DialogTitle>
            <DialogDescription className="text-center">
              Transaction #{lastSale?.id}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="flex justify-between text-sm mb-4 pb-4 border-b">
              <div>
                <p className="text-muted-foreground">Type</p>
                <p className="font-semibold uppercase">{lastSale?.type}</p>
              </div>
              {lastSale?.type === "cash" && lastSale?.paymentMethod && (
                <div>
                  <p className="text-muted-foreground">Paid Via</p>
                  <p className="font-semibold capitalize">{lastSale.paymentMethod}</p>
                </div>
              )}
              <div className="text-right">
                <p className="text-muted-foreground">Customer</p>
                <p className="font-semibold">{lastSale?.customerName || "Walk-in Customer"}</p>
              </div>
            </div>
            
            <div className="space-y-3 mb-4 pb-4 border-b">
              {lastSale?.cartItems?.map((item: any, i: number) => (
                <div key={i} className="flex justify-between text-sm">
                  <div className="flex-1">
                    <p className="font-medium">{item.name}</p>
                    <p className="text-muted-foreground text-xs">{item.quantity} x {formatCurrency(item.price)}</p>
                  </div>
                  <div className="font-medium">
                    {formatCurrency(item.price * item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatCurrency(lastSale?.subtotal || 0)}</span>
              </div>
              {lastSale?.discount > 0 && (
                <div className="flex justify-between text-sm text-green-600">
                  <span>Discount</span>
                  <span>-{formatCurrency(lastSale?.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold pt-2 border-t mt-2">
                <span>Total</span>
                <span>{formatCurrency(lastSale?.totalAmount || 0)}</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="mr-2 h-4 w-4" /> Print
            </Button>
            <Button onClick={() => setShowReceipt(false)} className="flex-1">
              New Sale
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Customer Modal */}
      <Dialog open={showNewCustomer} onOpenChange={setShowNewCustomer}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Customer</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={newCustomerName}
                onChange={(e) => setNewCustomerName(e.target.value)}
                placeholder="Ramesh Kumar"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                value={newCustomerPhone}
                onChange={(e) => setNewCustomerPhone(e.target.value)}
                placeholder="9876543210"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewCustomer(false)}>Cancel</Button>
            <Button onClick={handleCreateCustomer} disabled={!newCustomerName || !newCustomerPhone || createCustomer.isPending}>
              Save Customer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PackageIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m7.5 4.27 9 5.15" />
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </svg>
  );
}
