"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { MapPin, Check, Plus, Trash2, Edit2, Phone, Truck, RefreshCw } from "lucide-react";
import { schoolAdminService } from "@/features/school-admin/services/schoolAdminService";
import { useSchoolAdmin } from "@/features/school-admin/contexts/SchoolAdminContext";
import { toast } from "sonner";

export default function TransportManagement() {
  const { schoolId } = useSchoolAdmin();
  const [routes, setRoutes] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);

  const [showAddModal, setShowAddModal] = React.useState(false);
  const [showEditModal, setShowEditModal] = React.useState(false);
  const [editingRouteId, setEditingRouteId] = React.useState(null);
  const [editRouteData, setEditRouteData] = React.useState({
    route_name: "",
    vehicle_number: "",
    driver_name: "",
    driver_phone: "",
    capacity: "",
  });

  // Fetch routes
  React.useEffect(() => {
    const fetchRoutes = async () => {
      if (!schoolId) return;
      try {
        setLoading(true);
        setError(null);
        const data = await schoolAdminService.getTransportData(schoolId);
        setRoutes(data);
      } catch (err) {
        console.error("Error fetching transport routes:", err);
        setError(err);
        toast.error("Failed to load transport routes");
      } finally {
        setLoading(false);
      }
    };

    fetchRoutes();
  }, [schoolId]);

  const handleAddRoute = async () => {
    try {
      // Validation
      if (!editRouteData.route_name) {
        toast.error("Route name is required");
        return;
      }
      if (!editRouteData.vehicle_number) {
        toast.error("Vehicle number is required");
        return;
      }
      if (!editRouteData.driver_name) {
        toast.error("Driver name is required");
        return;
      }
      if (!editRouteData.driver_phone) {
        toast.error("Driver phone is required");
        return;
      }
      const capacity = parseInt(editRouteData.capacity);
      if (isNaN(capacity) || capacity < 1) {
        toast.error("Capacity must be a positive number");
        return;
      }

      await schoolAdminService.createTransportRoute(schoolId, {
        route_name: editRouteData.route_name,
        vehicle_number: editRouteData.vehicle_number,
        driver_name: editRouteData.driver_name,
        driver_phone: editRouteData.driver_phone,
        capacity: capacity,
      });

      toast.success("Route added successfully!");
      setShowAddModal(false);
      // Reset form
      setEditRouteData({
        route_name: "",
        vehicle_number: "",
        driver_name: "",
        driver_phone: "",
        capacity: "",
      });
      // Refresh list
      const data = await schoolAdminService.getTransportData(schoolId);
      setRoutes(data);
    } catch (err) {
      console.error("Error adding route:", err);
      toast.error("Failed to add route: " + (err.message || "Unknown error"));
    }
  };

  const handleUpdateRoute = async () => {
    try {
      // Validation (same as add)
      if (!editRouteData.route_name) {
        toast.error("Route name is required");
        return;
      }
      if (!editRouteData.vehicle_number) {
        toast.error("Vehicle number is required");
        return;
      }
      if (!editRouteData.driver_name) {
        toast.error("Driver name is required");
        return;
      }
      if (!editRouteData.driver_phone) {
        toast.error("Driver phone is required");
        return;
      }
      const capacity = parseInt(editRouteData.capacity);
      if (isNaN(capacity) || capacity < 1) {
        toast.error("Capacity must be a positive number");
        return;
      }

      await schoolAdminService.updateTransportRoute(editingRouteId, {
        route_name: editRouteData.route_name,
        vehicle_number: editRouteData.vehicle_number,
        driver_name: editRouteData.driver_name,
        driver_phone: editRouteData.driver_phone,
        capacity: capacity,
      });

      toast.success("Route updated successfully!");
      setShowEditModal(false);
      // Refresh list
      const data = await schoolAdminService.getTransportData(schoolId);
      setRoutes(data);
    } catch (err) {
      console.error("Error updating route:", err);
      toast.error("Failed to update route: " + (err.message || "Unknown error"));
    }
  };

  const handleDeleteRoute = async (id) => {
    try {
      await schoolAdminService.deleteTransportRoute(id);
      toast.success("Route deleted successfully!");
      // Refresh list
      const data = await schoolAdminService.getTransportData(schoolId);
      setRoutes(data);
    } catch (err) {
      console.error("Error deleting route:", err);
      toast.error("Failed to delete route: " + (err.message || "Unknown error"));
    }
  };

  if (loading) return <div className="text-center py-12">Loading transport routes...</div>;
  if (error) return <div className="text-center text-destructive p-6">Error loading transport routes: {error.message}</div>;

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <MapPin className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Total Routes
                </CardTitle>
                <p className="text-xs text-muted-foreground">{routes.length}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Badge variant="outline" className="text-xs">
              Active Routes
            </Badge>
          </CardContent>
        </Card>

        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <Truck className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Total Capacity
                </CardTitle>
                <p className="text-xs text-muted-foreground">{routes.reduce((sum, r) => sum + (r.capacity || 0), 0)} seats</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Badge variant="outline" className="text-xs">
              Fleet Size
            </Badge>
          </CardContent>
        </Card>

        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <Check className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Assign Students
                </CardTitle>
                <p className="text-xs text-muted-foreground">Coming Soon</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Badge variant="outline" className="text-xs">
              Student Transport
            </Badge>
          </CardContent>
        </Card>

        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <RefreshCw className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Refresh Data
                </CardTitle>
                <p className="text-xs text-muted-foreground">Click to refresh</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Badge variant="outline" className="text-xs">
              Live Data
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* Routes Table */}
      <Card>
        <CardHeader className="pb-4">
          <h2 className="text-lg font-semibold">Transport Routes</h2>
          <p className="text-sm text-muted-foreground">
            Manage school transportation routes
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-1/5">Route Name</TableHead>
                  <TableHead className="w-1/5">Vehicle</TableHead>
                  <TableHead className="w-1/5">Driver</TableHead>
                  <TableHead className="w-1/5">Contact</TableHead>
                  <TableHead className="w-1/5">Capacity</TableHead>
                  <TableHead className="w-1/5">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {routes.length > 0 ? (
                  routes.map((route) => (
                    <TableRow key={route.id} className="hover:bg-muted/50">
                      <TableCell>
                        {route.route_name}
                      </TableCell>
                      <TableCell>
                        {route.vehicle_number}
                      </TableCell>
                      <TableCell>
                        {route.driver_name}
                      </TableCell>
                      <TableCell>
                        {route.driver_phone}
                      </TableCell>
                      <TableCell>
                        {route.capacity} seats
                      </TableCell>
                      <TableCell className="flex justify-end space-x-2">
                        {editingRouteId === route.id ? (
                          <>
                            <button
                              onClick={handleUpdateRoute}
                              className="px-3 py-1 bg-primary/10 text-primary text-xs rounded-hover hover:bg-primary/20 transition-colors"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => setShowEditModal(false)}
                              className="px-3 py-1 bg-muted/10 text-muted-foreground text-xs rounded-hover hover:bg-muted/20 transition-colors"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => {
                                setEditRouteData({
                                  route_name: route.route_name,
                                  vehicle_number: route.vehicle_number,
                                  driver_name: route.driver_name,
                                  driver_phone: route.driver_phone,
                                  capacity: route.capacity.toString(),
                                });
                                setEditingRouteId(route.id);
                                setShowEditModal(true);
                              }}
                              className="px-3 py-1 bg-primary/10 text-primary text-xs rounded-hover hover:bg-primary/20 transition-colors"
                            >
                              <Edit2 className="mr-1 h-3 w-3" /> Edit
                            </button>
                            <button
                              onClick={() => handleDeleteRoute(route.id)}
                              className="px-3 py-1 bg-destructive/10 text-destructive text-xs rounded-hover hover:bg-destructive/20 transition-colors"
                            >
                              <Trash2 className="mr-1 h-3 w-3" /> Delete
                            </button>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-4">
                      No routes found. Click "Add Route" to get started.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Add Route Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-96 max-w-full p-6">
            <h2 className="text-xl font-bold mb-4">Add New Route</h2>
            <form onClick={e => e.stopPropagation()} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Route Name</label>
                <input
                  value={editRouteData.route_name}
                  onChange={(e) => setEditRouteData({...editRouteData, route_name: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Vehicle Number</label>
                <input
                  value={editRouteData.vehicle_number}
                  onChange={(e) => setEditRouteData({...editRouteData, vehicle_number: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Driver Name</label>
                <input
                  value={editRouteData.driver_name}
                  onChange={(e) => setEditRouteData({...editRouteData, driver_name: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Driver Phone</label>
                <input
                  value={editRouteData.driver_phone}
                  onChange={(e) => setEditRouteData({...editRouteData, driver_phone: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Capacity</label>
                <input
                  type="number"
                  value={editRouteData.capacity}
                  onChange={(e) => setEditRouteData({...editRouteData, capacity: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  min="1"
                  required
                />
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-muted/50 text-muted-foreground hover:bg-muted/100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddRoute}
                  className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  Add Route
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Route Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-96 max-w-full p-6">
            <h2 className="text-xl font-bold mb-4">Edit Route</h2>
            <form onClick={e => e.stopPropagation()} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Route Name</label>
                <input
                  value={editRouteData.route_name}
                  onChange={(e) => setEditRouteData({...editRouteData, route_name: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Vehicle Number</label>
                <input
                  value={editRouteData.vehicle_number}
                  onChange={(e) => setEditRouteData({...editRouteData, vehicle_number: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Driver Name</label>
                <input
                  value={editRouteData.driver_name}
                  onChange={(e) => setEditRouteData({...editRouteData, driver_name: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Driver Phone</label>
                <input
                  value={editRouteData.driver_phone}
                  onChange={(e) => setEditRouteData({...editRouteData, driver_phone: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Capacity</label>
                <input
                  type="number"
                  value={editRouteData.capacity}
                  onChange={(e) => setEditRouteData({...editRouteData, capacity: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  min="1"
                  required
                />
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 bg-muted/50 text-muted-foreground hover:bg-muted/100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleUpdateRoute}
                  className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}