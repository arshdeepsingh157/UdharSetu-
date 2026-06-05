import { useState } from "react";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import {
  useListProducts,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  useAdjustStock,
  getListProductsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Plus,
  Package,
  AlertCircle,
  Pencil,
  Trash2,
  BarChart2,
  Download,
  ArrowUpDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type ProductFormData = {
  name: string;
  sku: string;
  category: string;
  unit: string;
  price: string;
  costPrice: string;
  stock: string;
  lowStockThreshold: string;
};

const initialFormData: ProductFormData = {
  name: "",
  sku: "",
  category: "",
  unit: "",
  price: "",
  costPrice: "",
  stock: "",
  lowStockThreshold: "",
};

export default function Inventory() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [deletingProduct, setDeletingProduct] = useState<any>(null);
  const [formData, setFormData] = useState<ProductFormData>(initialFormData);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [adjustingProduct, setAdjustingProduct] = useState<any>(null);
  const [adjustDelta, setAdjustDelta] = useState<number>(0);
  const [adjustReason, setAdjustReason] = useState<string>("");

  const { data: products, isLoading } = useListProducts({ q: searchQuery });
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();
  const adjustStock = useAdjustStock();

  const handleOpenCreate = () => {
    setEditingProduct(null);
    setFormData(initialFormData);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (product: any) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      sku: product.sku || "",
      category: product.category || "",
      unit: product.unit || "",
      price: product.price.toString(),
      costPrice: product.costPrice.toString(),
      stock: product.stock.toString(),
      lowStockThreshold: product.lowStockThreshold?.toString() || "",
    });
    setIsDialogOpen(true);
  };

  const handleOpenDelete = (product: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingProduct(product);
    setIsDeleteDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.price || !formData.costPrice || !formData.stock) {
      toast({
        title: "Missing required fields",
        description: "Name, Price, Cost, and Stock are required.",
        variant: "destructive"
      });
      return;
    }

    const payload = {
      name: formData.name,
      sku: formData.sku || undefined,
      category: formData.category || undefined,
      unit: formData.unit || undefined,
      price: Number(formData.price),
      costPrice: Number(formData.costPrice),
      stock: Number(formData.stock),
      lowStockThreshold: formData.lowStockThreshold ? Number(formData.lowStockThreshold) : undefined,
    };

    if (editingProduct) {
      updateProduct.mutate(
        { id: editingProduct.id, data: payload },
        {
          onSuccess: () => {
            toast({ title: "Product updated successfully" });
            setIsDialogOpen(false);
            queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
          },
          onError: (err: any) => {
            toast({
              title: "Error updating product",
              description: err?.error || "Unknown error",
              variant: "destructive",
            });
          },
        }
      );
    } else {
      createProduct.mutate(
        { data: payload },
        {
          onSuccess: () => {
            toast({ title: "Product created successfully" });
            setIsDialogOpen(false);
            queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
          },
          onError: (err: any) => {
            toast({
              title: "Error creating product",
              description: err?.error || "Unknown error",
              variant: "destructive",
            });
          },
        }
      );
    }
  };

  const handleDelete = () => {
    if (!deletingProduct) return;

    deleteProduct.mutate(
      { id: deletingProduct.id },
      {
        onSuccess: () => {
          toast({ title: "Product deleted successfully" });
          setIsDeleteDialogOpen(false);
          queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Error deleting product",
            description: err?.error || "Unknown error",
            variant: "destructive",
          });
        },
      }
    );
  };

  const handleOpenAdjust = (product: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setAdjustingProduct(product);
    setAdjustDelta(0);
    setAdjustReason("");
    setIsAdjustOpen(true);
  };

  const handleAdjustStock = () => {
    if (!adjustingProduct || adjustDelta === 0) return;
    adjustStock.mutate(
      { params: { id: adjustingProduct.id }, data: { delta: adjustDelta, reason: adjustReason || undefined } },
      {
        onSuccess: () => {
          toast({ title: `Stock ${adjustDelta > 0 ? "added" : "removed"} successfully` });
          setIsAdjustOpen(false);
          queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
        },
        onError: (err: any) => {
          toast({ title: "Error adjusting stock", description: err?.error || "Unknown error", variant: "destructive" });
        },
      }
    );
  };

  const handleExportCsv = () => {
    window.open("/api/products/export/csv", "_blank");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Inventory</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
          <Button onClick={handleOpenCreate}>
            <Plus className="mr-2 h-4 w-4" /> Add Product
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <div className="border rounded-md bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Category / SKU</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Cost</TableHead>
              <TableHead className="text-right">Margin</TableHead>
              <TableHead className="text-right">Stock</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-[150px]" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-[100px]" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="h-4 w-[60px] ml-auto" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="h-4 w-[60px] ml-auto" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="h-4 w-[60px] ml-auto" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="h-4 w-[40px] ml-auto" /></TableCell>
                  <TableCell></TableCell>
                </TableRow>
              ))
            ) : products?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-48 text-center">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <Package className="h-8 w-8 mb-2 opacity-20" />
                    <p>No products found</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              products?.map((product) => {
                const margin = product.price > 0 ? ((product.price - product.costPrice) / product.price) * 100 : 0;
                const isLowStock = product.stock <= (product.lowStockThreshold || 0);

                return (
                  <TableRow 
                    key={product.id} 
                    className="group cursor-pointer hover:bg-muted/50"
                    onClick={() => handleOpenEdit(product)}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {product.name}
                        {isLowStock && (
                          <Badge variant="destructive" className="h-5 px-1.5 rounded-sm">
                            Low Stock
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <span className="text-muted-foreground">{product.category || "-"}</span>
                        {product.sku && <span className="block text-xs text-muted-foreground/70">{product.sku}</span>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(product.price)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {formatCurrency(product.costPrice)}
                    </TableCell>
                    <TableCell className="text-right">
                      <span className={`text-sm ${margin > 20 ? 'text-green-600 dark:text-green-400' : margin < 10 ? 'text-destructive' : 'text-muted-foreground'}`}>
                        {margin.toFixed(1)}%
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className={`font-medium ${isLowStock ? 'text-destructive' : ''}`}>
                        {product.stock} {product.unit || ''}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-500 hover:text-blue-600" onClick={(e) => handleOpenAdjust(product, e)} title="Adjust Stock">
                          <ArrowUpDown className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); handleOpenEdit(product); }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={(e) => handleOpenDelete(product, e)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create/Edit Modal */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{editingProduct ? "Edit Product" : "Add Product"}</DialogTitle>
            <DialogDescription>
              {editingProduct ? "Update product details." : "Add a new product to your inventory."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4 sm:grid-cols-2">
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Paint Brush"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sku">SKU</Label>
              <Input
                id="sku"
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                placeholder="PB-001"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="category">Category</Label>
              <Input
                id="category"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                placeholder="Paint Supplies"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="price">Selling Price (₹) *</Label>
              <Input
                id="price"
                type="number"
                min="0"
                step="0.01"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                placeholder="350.00"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="costPrice">Cost Price (₹) *</Label>
              <Input
                id="costPrice"
                type="number"
                min="0"
                step="0.01"
                value={formData.costPrice}
                onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })}
                placeholder="300.00"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="stock">Current Stock *</Label>
              <Input
                id="stock"
                type="number"
                min="0"
                value={formData.stock}
                onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                placeholder="50"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="unit">Unit</Label>
              <Input
                id="unit"
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                placeholder="kg, pcs, box,bucket, etc."
              />
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="lowStockThreshold">Low Stock Alert Threshold</Label>
              <Input
                id="lowStockThreshold"
                type="number"
                min="0"
                value={formData.lowStockThreshold}
                onChange={(e) => setFormData({ ...formData, lowStockThreshold: e.target.value })}
                placeholder="Alert when stock falls below... (e.g. 5)"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={createProduct.isPending || updateProduct.isPending}>
              {createProduct.isPending || updateProduct.isPending ? "Saving..." : "Save Product"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <span className="font-bold">{deletingProduct?.name}</span>? 
              This action cannot be undone.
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

      {/* Adjust Stock Dialog */}
      <Dialog open={isAdjustOpen} onOpenChange={setIsAdjustOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Adjust Stock — {adjustingProduct?.name}</DialogTitle>
            <DialogDescription>
              Current stock: <strong>{adjustingProduct?.stock} {adjustingProduct?.unit || 'units'}</strong>.
              Enter a positive number to add (restock) or negative to reduce (wastage/adjustment).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="delta">Quantity Change</Label>
              <Input
                id="delta"
                type="number"
                value={adjustDelta || ""}
                onChange={(e) => setAdjustDelta(Number(e.target.value))}
                placeholder="+10 to add, -5 to remove"
              />
              {adjustDelta !== 0 && (
                <p className="text-sm text-muted-foreground">
                  New stock will be: <strong>{Math.max(0, (adjustingProduct?.stock || 0) + adjustDelta)} {adjustingProduct?.unit || 'units'}</strong>
                </p>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="reason">Reason (optional)</Label>
              <Textarea
                id="reason"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="Restock from supplier, wastage, damage..."
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAdjustOpen(false)}>Cancel</Button>
            <Button
              onClick={handleAdjustStock}
              disabled={adjustDelta === 0 || adjustStock.isPending}
              variant={adjustDelta < 0 ? "destructive" : "default"}
            >
              {adjustStock.isPending ? "Saving..." : adjustDelta >= 0 ? "Add Stock" : "Remove Stock"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
