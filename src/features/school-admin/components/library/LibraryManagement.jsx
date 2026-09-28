"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Check, Plus, Trash2, Edit2, ChevronRight, RefreshCw } from "lucide-react";
import { schoolAdminService } from "@/features/school-admin/services/schoolAdminService";
import { useSchoolAdmin } from "@/features/school-admin/contexts/SchoolAdminContext";
import { toast } from "sonner";

export default function LibraryManagement() {
  const { schoolId } = useSchoolAdmin();
  const [books, setBooks] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);

  const [showAddModal, setShowAddModal] = React.useState(false);
  const [showEditModal, setShowEditModal] = React.useState(false);
  const [editingBookId, setEditingBookId] = React.useState(null);
  const [editBookData, setEditBookData] = React.useState({
    title: "",
    author: "",
    isbn: "",
    category: "",
    total_copies: "",
    available_copies: "",
  });

  // Fetch books
  React.useEffect(() => {
    const fetchBooks = async () => {
      if (!schoolId) return;
      try {
        setLoading(true);
        setError(null);
        const data = await schoolAdminService.getLibraryBooks(schoolId);
        setBooks(data);
      } catch (err) {
        console.error("Error fetching library books:", err);
        setError(err);
        toast.error("Failed to load library books");
      } finally {
        setLoading(false);
      }
    };

    fetchBooks();
  }, [schoolId]);

  const handleAddBook = async () => {
    try {
      // Validation
      if (!editBookData.title) {
        toast.error("Title is required");
        return;
      }
      if (!editBookData.author) {
        toast.error("Author is required");
        return;
      }
      if (!editBookData.isbn) {
        toast.error("ISBN is required");
        return;
      }
      if (!editBookData.category) {
        toast.error("Category is required");
        return;
      }
      const totalCopies = parseInt(editBookData.total_copies);
      if (isNaN(totalCopies) || totalCopies < 1) {
        toast.error("Total copies must be a positive number");
        return;
      }
      const availableCopies = parseInt(editBookData.available_copies);
      if (isNaN(availableCopies) || availableCopies < 0 || availableCopies > totalCopies) {
        toast.error("Available copies must be between 0 and total copies");
        return;
      }

      await schoolAdminService.createLibraryBook(schoolId, {
        title: editBookData.title,
        author: editBookData.author,
        isbn: editBookData.isbn,
        category: editBookData.category,
        total_copies: totalCopies,
        available_copies: availableCopies,
      });

      toast.success("Book added successfully!");
      setShowAddModal(false);
      // Reset form
      setEditBookData({
        title: "",
        author: "",
        isbn: "",
        category: "",
        total_copies: "",
        available_copies: "",
      });
      // Refresh list
      const data = await schoolAdminService.getLibraryBooks(schoolId);
      setBooks(data);
    } catch (err) {
      console.error("Error adding book:", err);
      toast.error("Failed to add book: " + (err.message || "Unknown error"));
    }
  };

  const handleUpdateBook = async () => {
    try {
      // Validation (same as add)
      if (!editBookData.title) {
        toast.error("Title is required");
        return;
      }
      if (!editBookData.author) {
        toast.error("Author is required");
        return;
      }
      if (!editBookData.isbn) {
        toast.error("ISBN is required");
        return;
      }
      if (!editBookData.category) {
        toast.error("Category is required");
        return;
      }
      const totalCopies = parseInt(editBookData.total_copies);
      if (isNaN(totalCopies) || totalCopies < 1) {
        toast.error("Total copies must be a positive number");
        return;
      }
      const availableCopies = parseInt(editBookData.available_copies);
      if (isNaN(availableCopies) || availableCopies < 0 || availableCopies > totalCopies) {
        toast.error("Available copies must be between 0 and total copies");
        return;
      }

      await schoolAdminService.updateLibraryBook(editingBookId, {
        title: editBookData.title,
        author: editBookData.author,
        isbn: editBookData.isbn,
        category: editBookData.category,
        total_copies: totalCopies,
        available_copies: availableCopies,
      });

      toast.success("Book updated successfully!");
      setShowEditModal(false);
      // Refresh list
      const data = await schoolAdminService.getLibraryBooks(schoolId);
      setBooks(data);
    } catch (err) {
      console.error("Error updating book:", err);
      toast.error("Failed to update book: " + (err.message || "Unknown error"));
    }
  };

  const handleDeleteBook = async (id) => {
    try {
      await schoolAdminService.deleteLibraryBook(id);
      toast.success("Book deleted successfully!");
      // Refresh list
      const data = await schoolAdminService.getLibraryBooks(schoolId);
      setBooks(data);
    } catch (err) {
      console.error("Error deleting book:", err);
      toast.error("Failed to delete book: " + (err.message || "Unknown error"));
    }
  };

  if (loading) return <div className="text-center py-12">Loading library books...</div>;
  if (error) return <div className="text-center text-destructive p-6">Error loading library books: {error.message}</div>;

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <BookOpen className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Total Books
                </CardTitle>
                <p className="text-xs text-muted-foreground">{books.reduce((sum, b) => sum + (b.total_copies || 0), 0)}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Badge variant="outline" className="text-xs">
              {books.length} Titles
            </Badge>
          </CardContent>
        </Card>

        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <Check className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Available Copies
                </CardTitle>
                <p className="text-xs text-muted-foreground">{books.reduce((sum, b) => sum + (b.available_copies || 0), 0)}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Badge variant="outline" className="text-xs">
              {(books.length > 0 ? (books.reduce((sum, b) => sum + (b.available_copies || 0), 0) / books.reduce((sum, b) => sum + (b.total_copies || 0), 0) * 100) : 0).toFixed(0)}% Available
            </Badge>
          </CardContent>
        </Card>

        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <Plus className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Add New Book
                </CardTitle>
                <p className="text-xs text-muted-foreground">Click to add</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <button
              onClick={() => {
                setEditBookData({
                  title: "",
                  author: "",
                  isbn: "",
                  category: "",
                  total_copies: "",
                  available_copies: "",
                });
                setShowAddModal(true);
              }}
              className="w-full h-12 bg-primary/10 text-primary rounded-hover hover:bg-primary/20 transition-colors"
            >
              + Add Book
            </button>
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

      {/* Books Table */}
      <Card>
        <CardHeader className="pb-4">
          <h2 className="text-lg font-semibold">Library Collection</h2>
          <p className="text-sm text-muted-foreground">
            Manage your school's library books
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-1/6">Title</TableHead>
                  <TableHead className="w-1/6">Author</TableHead>
                  <TableHead className="w-1/6">ISBN</TableHead>
                  <TableHead className="w-1/6">Category</TableHead>
                  <TableHead className="w-1/6">Copies</TableHead>
                  <TableHead className="w-1/6">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {books.length > 0 ? (
                  books.map((book) => (
                    <TableRow key={book.id} className="hover:bg-muted/50">
                      <TableCell>
                        {book.title}
                      </TableCell>
                      <TableCell>
                        {book.author}
                      </TableCell>
                      <TableCell>
                        {book.isbn}
                      </TableCell>
                      <TableCell>
                        {book.category}
                      </TableCell>
                      <TableCell className="flex flex-col">
                        <span>{book.available_copies}/{book.total_copies}</span>
                        <span className="mt-1">Available</span>
                      </TableCell>
                      <TableCell className="flex justify-end space-x-2">
                        {editingBookId === book.id ? (
                          <>
                            <button
                              onClick={handleUpdateBook}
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
                                setEditBookData({
                                  title: book.title,
                                  author: book.author,
                                  isbn: book.isbn,
                                  category: book.category,
                                  total_copies: book.total_copies.toString(),
                                  available_copies: book.available_copies.toString(),
                                });
                                setEditingBookId(book.id);
                                setShowEditModal(true);
                              }}
                              className="px-3 py-1 bg-primary/10 text-primary text-xs rounded-hover hover:bg-primary/20 transition-colors"
                            >
                              <Edit2 className="mr-1 h-3 w-3" /> Edit
                            </button>
                            <button
                              onClick={() => handleDeleteBook(book.id)}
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
                      No books found. Click "Add Book" to get started.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Add Book Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-96 max-w-full p-6">
            <h2 className="text-xl font-bold mb-4">Add New Book</h2>
            <form onClick={e => e.stopPropagation()} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Title</label>
                <input
                  value={editBookData.title}
                  onChange={(e) => setEditBookData({...editBookData, title: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Author</label>
                <input
                  value={editBookData.author}
                  onChange={(e) => setEditBookData({...editBookData, author: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">ISBN</label>
                <input
                  value={editBookData.isbn}
                  onChange={(e) => setEditBookData({...editBookData, isbn: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Category</label>
                <input
                  value={editBookData.category}
                  onChange={(e) => setEditBookData({...editBookData, category: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Total Copies</label>
                <input
                  type="number"
                  value={editBookData.total_copies}
                  onChange={(e) => setEditBookData({...editBookData, total_copies: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  min="1"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Available Copies</label>
                <input
                  type="number"
                  value={editBookData.available_copies}
                  onChange={(e) => setEditBookData({...editBookData, available_copies: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  min="0"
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
                  onClick={handleAddBook}
                  className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  Add Book
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Book Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-96 max-w-full p-6">
            <h2 className="text-xl font-bold mb-4">Edit Book</h2>
            <form onClick={e => e.stopPropagation()} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Title</label>
                <input
                  value={editBookData.title}
                  onChange={(e) => setEditBookData({...editBookData, title: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Author</label>
                <input
                  value={editBookData.author}
                  onChange={(e) => setEditBookData({...editBookData, author: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">ISBN</label>
                <input
                  value={editBookData.isbn}
                  onChange={(e) => setEditBookData({...editBookData, isbn: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Category</label>
                <input
                  value={editBookData.category}
                  onChange={(e) => setEditBookData({...editBookData, category: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Total Copies</label>
                <input
                  type="number"
                  value={editBookData.total_copies}
                  onChange={(e) => setEditBookData({...editBookData, total_copies: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  min="1"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Available Copies</label>
                <input
                  type="number"
                  value={editBookData.available_copies}
                  onChange={(e) => setEditBookData({...editBookData, available_copies: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  min="0"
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
                  onClick={handleUpdateBook}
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