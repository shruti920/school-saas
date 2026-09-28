"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Home, Check, Plus, Trash2, Edit2, User, MapPin, RefreshCw } from "lucide-react";
import { schoolAdminService } from "@/features/school-admin/services/schoolAdminService";
import { useSchoolAdmin } from "@/features/school-admin/contexts/SchoolAdminContext";
import { toast } from "sonner";

export default function HostelManagement() {
  const { schoolId } = useSchoolAdmin();
  const [rooms, setRooms] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);

  const [showAddModal, setShowAddModal] = React.useState(false);
  const [showEditModal, setShowEditModal] = React.useState(false);
  const [editingRoomId, setEditingRoomId] = React.useState(null);
  const [editRoomData, setEditRoomData] = React.useState({
    block_name: "",
    room_number: "",
    capacity: "",
    warden_profile_id: "",
  });

  // Fetch rooms
  React.useEffect(() => {
    const fetchRooms = async () => {
      if (!schoolId) return;
      try {
        setLoading(true);
        setError(null);
        const data = await schoolAdminService.getHostelRooms(schoolId);
        setRooms(data);
      } catch (err) {
        console.error("Error fetching hostel rooms:", err);
        setError(err);
        toast.error("Failed to load hostel rooms");
      } finally {
        setLoading(false);
      }
    };

    fetchRooms();
  }, [schoolId]);

  const handleAddRoom = async () => {
    try {
      // Validation
      if (!editRoomData.block_name) {
        toast.error("Block name is required");
        return;
      }
      if (!editRoomData.room_number) {
        toast.error("Room number is required");
        return;
      }
      const capacity = parseInt(editRoomData.capacity);
      if (isNaN(capacity) || capacity < 1) {
        toast.error("Capacity must be a positive number");
        return;
      }

      await schoolAdminService.createHostelRoom(schoolId, {
        block_name: editRoomData.block_name,
        room_number: editRoomData.room_number,
        capacity: capacity,
        warden_profile_id: editRoomData.warden_profile_id || null,
      });

      toast.success("Hostel room added successfully!");
      setShowAddModal(false);
      // Reset form
      setEditRoomData({
        block_name: "",
        room_number: "",
        capacity: "",
        warden_profile_id: "",
      });
      // Refresh list
      const data = await schoolAdminService.getHostelRooms(schoolId);
      setRooms(data);
    } catch (err) {
      console.error("Error adding hostel room:", err);
      toast.error("Failed to add hostel room: " + (err.message || "Unknown error"));
    }
  };

  const handleUpdateRoom = async () => {
    try {
      // Validation (same as add)
      if (!editRoomData.block_name) {
        toast.error("Block name is required");
        return;
      }
      if (!editRoomData.room_number) {
        toast.error("Room number is required");
        return;
      }
      const capacity = parseInt(editRoomData.capacity);
      if (isNaN(capacity) || capacity < 1) {
        toast.error("Capacity must be a positive number");
        return;
      }

      await schoolAdminService.updateHostelRoom(editingRoomId, {
        block_name: editRoomData.block_name,
        room_number: editRoomData.room_number,
        capacity: capacity,
        warden_profile_id: editRoomData.warden_profile_id || null,
      });

      toast.success("Hostel room updated successfully!");
      setShowEditModal(false);
      // Refresh list
      const data = await schoolAdminService.getHostelRooms(schoolId);
      setRooms(data);
    } catch (err) {
      console.error("Error updating hostel room:", err);
      toast.error("Failed to update hostel room: " + (err.message || "Unknown error"));
    }
  };

  const handleDeleteRoom = async (id) => {
    try {
      await schoolAdminService.deleteHostelRoom(id);
      toast.success("Hostel room deleted successfully!");
      // Refresh list
      const data = await schoolAdminService.getHostelRooms(schoolId);
      setRooms(data);
    } catch (err) {
      console.error("Error deleting hostel room:", err);
      toast.error("Failed to delete hostel room: " + (err.message || "Unknown error"));
    }
  };

  if (loading) return <div className="text-center py-12">Loading hostel rooms...</div>;
  if (error) return <div className="text-center text-destructive p-6">Error loading hostel rooms: {error.message}</div>;

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <Home className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Total Blocks
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {[...new Set(rooms.map(r => r.block_name))].length}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Badge variant="outline" className="text-xs">
              Hostel Blocks
            </Badge>
          </CardContent>
        </Card>

        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <MapPin className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Total Rooms
                </CardTitle>
                <p className="text-xs text-muted-foreground">{rooms.length}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Badge variant="outline" className="text-xs">
              Available Rooms
            </Badge>
          </CardContent>
        </Card>

        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <User className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Total Capacity
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {rooms.reduce((sum, r) => sum + (r.capacity || 0), 0)} beds
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Badge variant="outline" className="text-xs">
              Bed Capacity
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

      {/* Rooms Table */}
      <Card>
        <CardHeader className="pb-4">
          <h2 className="text-lg font-semibold">Hostel Rooms</h2>
          <p className="text-sm text-muted-foreground">
            Manage hostel blocks and rooms
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-1/5">Block</TableHead>
                  <TableHead className="w-1/5">Room Number</TableHead>
                  <TableHead className="w-1/5">Capacity</TableHead>
                  <TableHead className="w-1/5">Warden</TableHead>
                  <TableHead className="w-1/5">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rooms.length > 0 ? (
                  rooms.map((room) => (
                    <TableRow key={room.id} className="hover:bg-muted/50">
                      <TableCell>
                        {room.block_name}
                      </TableCell>
                      <TableCell>
                        {room.room_number}
                      </TableCell>
                      <TableCell>
                        {room.capacity} beds
                      </TableCell>
                      <TableCell>
                        {room.warden ? room.warden.full_name : "Not Assigned"}
                      </TableCell>
                      <TableCell className="flex justify-end space-x-2">
                        {editingRoomId === room.id ? (
                          <>
                            <button
                              onClick={handleUpdateRoom}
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
                                setEditRoomData({
                                  block_name: room.block_name,
                                  room_number: room.room_number,
                                  capacity: room.capacity.toString(),
                                  warden_profile_id: room.warden_profile_id || "",
                                });
                                setEditingRoomId(room.id);
                                setShowEditModal(true);
                              }}
                              className="px-3 py-1 bg-primary/10 text-primary text-xs rounded-hover hover:bg-primary/20 transition-colors"
                            >
                              <Edit2 className="mr-1 h-3 w-3" /> Edit
                            </button>
                            <button
                              onClick={() => handleDeleteRoom(room.id)}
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
                    <TableCell colSpan={5} className="text-center py-4">
                      No hostel rooms found. Click "Add Room" to get started.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Add Room Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-96 max-w-full p-6">
            <h2 className="text-xl font-bold mb-4">Add Hostel Room</h2>
            <form onClick={e => e.stopPropagation()} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Block Name</label>
                <input
                  value={editRoomData.block_name}
                  onChange={(e) => setEditRoomData({...editRoomData, block_name: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Room Number</label>
                <input
                  value={editRoomData.room_number}
                  onChange={(e) => setEditRoomData({...editRoomData, room_number: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Capacity (Beds)</label>
                <input
                  type="number"
                  value={editRoomData.capacity}
                  onChange={(e) => setEditRoomData({...editRoomData, capacity: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  min="1"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Warden (Optional)</label>
                <select
                  value={editRoomData.warden_profile_id}
                  onChange={(e) => setEditRoomData({...editRoomData, warden_profile_id: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Select Warden (Staff)</option>
                  {/* In a real app, you would fetch staff with role warden or appropriate */}
                  {/* For now, we leave empty; you can extend to fetch staff */}
                </select>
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
                  onClick={handleAddRoom}
                  className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  Add Room
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Room Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-96 max-w-full p-6">
            <h2 className="text-xl font-bold mb-4">Edit Hostel Room</h2>
            <form onClick={e => e.stopPropagation()} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Block Name</label>
                <input
                  value={editRoomData.block_name}
                  onChange={(e) => setEditRoomData({...editRoomData, block_name: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Room Number</label>
                <input
                  value={editRoomData.room_number}
                  onChange={(e) => setEditRoomData({...editRoomData, room_number: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Capacity (Beds)</label>
                <input
                  type="number"
                  value={editRoomData.capacity}
                  onChange={(e) => setEditRoomData({...editRoomData, capacity: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  min="1"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Warden (Optional)</label>
                <select
                  value={editRoomData.warden_profile_id}
                  onChange={(e) => setEditRoomData({...editRoomData, warden_profile_id: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Select Warden (Staff)</option>
                  {/* Same as above */}
                </select>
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
                  onClick={handleUpdateRoom}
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