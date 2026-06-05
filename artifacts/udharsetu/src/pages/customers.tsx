import { useState } from "react";
import { Link } from "wouter";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import {
  useListCustomers,
  useCreateCustomer,
  getListCustomersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Plus,
  Users,
  ChevronRight,
  Phone,
  Mail,
  AlertCircle,
  Download,
  Clock,
  MessageCircle,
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

function daysSince(date: string | Date) {
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

export default function Customers() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: customers, isLoading } = useListCustomers({ q: searchQuery });
  const createCustomer = useCreateCustomer();

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    notes: "",
  });

  const handleExportCsv = () => {
    window.open("/api/customers/export/csv", "_blank");
  };

  const handleCreateCustomer = () => {
    if (!formData.name || !formData.phone) {
      toast({
        title: "Required fields missing",
        description: "Name and Phone are required",
        variant: "destructive"
      });
      return;
    }

    createCustomer.mutate(
      {
        data: {
          name: formData.name,
          phone: formData.phone,
          email: formData.email || undefined,
          notes: formData.notes || undefined,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Customer created successfully" });
          setIsCreateOpen(false);
          setFormData({ name: "", phone: "", email: "", notes: "" });
          queryClient.invalidateQueries({ queryKey: getListCustomersQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Error creating customer",
            description: err?.error || "Unknown error",
            variant: "destructive",
          });
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Customers</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> Add Customer
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add Customer</DialogTitle>
              <DialogDescription>
                Add a new customer to your database to track their purchases and udhaar.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ramesh Kumar"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="phone">Phone Number *</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="9876543210"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="ramesh@example.com"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="notes">Description</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="e.g. Regular customer, VIP, defaulter, preferred items..."
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
              <Button onClick={handleCreateCustomer} disabled={createCustomer.isPending || !formData.name || !formData.phone}>
                {createCustomer.isPending ? "Saving..." : "Save Customer"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search customers..."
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
              <TableHead>Contact</TableHead>
              <TableHead className="text-right">Outstanding (Udhaar)</TableHead>
              <TableHead>Last Activity</TableHead>
              <TableHead className="w-[80px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-[150px]" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-[100px]" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="h-4 w-[80px] ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-[120px]" /></TableCell>
                  <TableCell></TableCell>
                </TableRow>
              ))
            ) : customers?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-48 text-center">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <Users className="h-8 w-8 mb-2 opacity-20" />
                    <p>No customers found</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              customers?.map((customer) => {
                const days = customer.totalCredit > 0 ? daysSince(customer.updatedAt) : null;
                const reminderText = encodeURIComponent(
                  `Hi ${customer.name}, you have an outstanding balance of ₹${customer.totalCredit.toFixed(2)} at our shop. Please settle at your earliest convenience. Thank you!`
                );
                return (
                  <TableRow key={customer.id} className="group cursor-pointer hover:bg-muted/50">
                    <TableCell className="font-medium">
                      <Link href={`/customers/${customer.id}`} className="flex items-center w-full h-full">
                        {customer.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col space-y-1 text-sm text-muted-foreground">
                        <span className="flex items-center"><Phone className="mr-2 h-3 w-3" />{customer.phone}</span>
                        {customer.email && <span className="flex items-center"><Mail className="mr-2 h-3 w-3" />{customer.email}</span>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {customer.totalCredit > 0 ? (
                        <div className="flex flex-col items-end gap-1">
                          <Badge variant="destructive" className="ml-auto">
                            <AlertCircle className="w-3 h-3 mr-1" />
                            {formatCurrency(customer.totalCredit)}
                          </Badge>
                          {days !== null && days > 0 && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {days}d pending
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">{formatCurrency(0)}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {formatDateTime(customer.updatedAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {customer.totalCredit > 0 && (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-green-600 hover:text-green-700 opacity-0 group-hover:opacity-100 transition-opacity"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    window.open(`https://wa.me/${customer.phone.replace(/\D/g, "")}?text=${reminderText}`, "_blank");
                                  }}
                                >
                                  <MessageCircle className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Send WhatsApp Reminder</TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        )}
                        <Link href={`/customers/${customer.id}`}>
                          <Button variant="ghost" size="icon" className="h-8 w-8 group-hover:text-primary transition-colors">
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
