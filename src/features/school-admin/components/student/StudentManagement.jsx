"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  UserPlus,
  Edit2,
  Trash2,
  RefreshCw,
  Calendar,
  MapPin,
  Phone,
  Mail,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { schoolAdminService } from "@/features/school-admin/services/schoolAdminService";
import { useSchoolAdmin } from "@/features/school-admin/contexts/SchoolAdminContext";
import { toast } from "sonner";

export default function StudentManagement() {
  const { schoolId } = useSchoolAdmin();
  const [students, setStudents] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);

  // For dropdowns in forms
  const [classes, setClasses] = React.useState([]);
  const [sections, setSections] = React.useState([]);

  // Form state
  const [showAddModal, setShowAddModal] = React.useState(false);
  const [showEditModal, setShowEditModal] = React.useState(false);
  const [editingStudentId, setEditingStudentId] = React.useState(null);
  const [editStudentData, setEditStudentData] = React.useState({
    first_name: "",
    last_name: "",
    date_of_birth: "",
    gender: "",
    admission_no: "",
    admission_date: "",
    class_id: "",
    section_id: "",
  });

  // Better approach: fetch all needed data
  const loadAllData = async () => {
    if (!schoolId) return;
    try {
      setLoading(true);
      setError(null);

      const [studentsData, classesData] = await Promise.all([
        schoolAdminService.getStudents(schoolId),
        schoolAdminService.getAcademicData(schoolId)
      ]);

      setStudents(studentsData);
      setClasses(classesData.classes || []);

      // Flatten sections from all classes
      const allSections = [];
      classesData.classes?.forEach(cls => {
        if (cls.sections) {
          allSections.push(...cls.sections);
        }
      });
      setSections(allSections);
    } catch (err) {
      console.error("Error loading student management data:", err);
      setError(err);
      toast.error("Failed to load student data");
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      if (!schoolId) return;
      try {
        setLoading(true);
        setError(null);

        const [studentsData, classesData] = await Promise.all([
          schoolAdminService.getStudents(schoolId),
          schoolAdminService.getAcademicData(schoolId)
        ]);

        // Only set state if component is still mounted
        if (isMounted) {
          setStudents(studentsData);
          setClasses(classesData.classes || []);

          // Flatten sections from all classes
          const allSections = [];
          classesData.classes?.forEach(cls => {
            if (cls.sections) {
              allSections.push(...cls.sections);
            }
          });
          setSections(allSections);
        }
      } catch (err) {
        console.error("Error loading student management data:", err);
        if (isMounted) {
          setError(err);
          toast.error("Failed to load student data");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      isMounted = false;
    };
  }, [schoolId]);

  // Handle form submission for adding a student
  const handleAddStudent = async () => {
    try {
      // Validation
      if (!editStudentData.first_name.trim()) {
        toast.error("First name is required");
        return;
      }
      if (!editStudentData.last_name.trim()) {
        toast.error("Last name is required");
        return;
      }
      if (!editStudentData.date_of_birth) {
        toast.error("Date of birth is required");
        return;
      }
      if (!editStudentData.gender) {
        toast.error("Gender is required");
        return;
      }
      if (!editStudentData.admission_no) {
        toast.error("Admission number is required");
        return;
      }
      if (!editStudentData.admission_date) {
        toast.error("Admission date is required");
        return;
      }
      if (!editStudentData.class_id) {
        toast.error("Class is required");
        return;
      }
      if (!editStudentData.section_id) {
        toast.error("Section is required");
        return;
      }

      await schoolAdminService.createStudent(schoolId, {
        first_name: editStudentData.first_name.trim(),
        last_name: editStudentData.last_name.trim(),
        date_of_birth: editStudentData.date_of_birth,
        gender: editStudentData.gender,
        admission_no: editStudentData.admission_no.trim(),
        admission_date: editStudentData.admission_date,
        class_id: editStudentData.class_id,
        section_id: editStudentData.section_id
      });

      toast.success("Student added successfully!");
      setShowAddModal(false);
      // Reset form
      setEditStudentData({
        first_name: "",
        last_name: "",
        date_of_birth: "",
        gender: "",
        admission_no: "",
        admission_date: "",
        class_id: "",
        section_id: "",
      });
      await loadAllData(); // Refresh data
    } catch (err) {
      console.error("Error adding student:", err);
      toast.error("Failed to add student: " + (err.message || "Unknown error"));
    }
  };

  // Handle form submission for updating a student
  const handleUpdateStudent = async () => {
    try {
      // Validation (same as add)
      if (!editStudentData.first_name.trim()) {
        toast.error("First name is required");
        return;
      }
      if (!editStudentData.last_name.trim()) {
        toast.error("Last name is required");
        return;
      }
      if (!editStudentData.date_of_birth) {
        toast.error("Date of birth is required");
        return;
      }
      if (!editStudentData.gender) {
        toast.error("Gender is required");
        return;
      }
      if (!editStudentData.admission_no) {
        toast.error("Admission number is required");
        return;
      }
      if (!editStudentData.admission_date) {
        toast.error("Admission date is required");
        return;
      }
      if (!editStudentData.class_id) {
        toast.error("Class is required");
        return;
      }
      if (!editStudentData.section_id) {
        toast.error("Section is required");
        return;
      }

      await schoolAdminService.updateStudent(editingStudentId, {
        first_name: editStudentData.first_name.trim(),
        last_name: editStudentData.last_name.trim(),
        date_of_birth: editStudentData.date_of_birth,
        gender: editStudentData.gender,
        admission_no: editStudentData.admission_no.trim(),
        admission_date: editStudentData.admission_date,
        class_id: editStudentData.class_id,
        section_id: editStudentData.section_id
      });

      toast.success("Student updated successfully!");
      setShowEditModal(false);
      setEditingStudentId(null);
      await loadAllData(); // Refresh data
    } catch (err) {
      console.error("Error updating student:", err);
      toast.error("Failed to update student: " + (err.message || "Unknown error"));
    }
  };

  // Handle deleting a student
  const handleDeleteStudent = async (studentId) => {
    try {
      await schoolAdminService.deleteStudent(studentId);
      toast.success("Student deleted successfully!");
      await loadAllData(); // Refresh data
    } catch (err) {
      console.error("Error deleting student:", err);
      toast.error("Failed to delete student: " + (err.message || "Unknown error"));
    }
  };

  // Populate edit form when editing a student
  const populateEditForm = (student) => {
    // Split full_name into first and last name for the form
    const nameParts = student.full_name ? student.full_name.split(' ') : ['', ''];
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';

    setEditStudentData({
      first_name: firstName,
      last_name: lastName,
      date_of_birth: student.date_of_birth || "",
      gender: student.gender || "",
      admission_no: student.admission_no || "",
      admission_date: student.admission_date || "",
      class_id: student.class_id?.toString() || "",
      section_id: student.section_id?.toString() || "",
    });
    setEditingStudentId(student.id);
    setShowEditModal(true);
  };

  if (loading) return <div className="text-center py-12">Loading students...</div>;
  if (error) return <div className="text-center text-destructive p-6">Error loading students: {error.message}</div>;

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <UserPlus className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Total Students
                </CardTitle>
                <p className="text-xs text-muted-foreground">{students.length}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Badge variant="outline" className="text-xs">
              Active
            </Badge>
          </CardContent>
        </Card>

        {/* We could add more stats like gender distribution, etc. */}
        {/* For simplicity, we'll just show total students for now */}
        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <Calendar className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Recent Admissions
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {/* Calculate recent admissions (last 30 days) */}
                  {students.filter(s => {
                    const admDate = new Date(s.admission_date);
                    const thirtyDaysAgo = new Date();
                    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
                    return admDate >= thirtyDaysAgo;
                  }).length}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Badge variant="outline" className="text-xs">
              Last 30 Days
            </Badge>
          </CardContent>
        </Card>

        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <RefreshCw className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Sync Status
                </CardTitle>
                <p className="text-xs text-muted-foreground">Live Data</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <Badge variant="outline" className="text-xs">
              Synced
            </Badge>
          </CardContent>
        </Card>

        <Card className="bg-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center space-x-3">
              <UserPlus className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="text-sm font-semibold text-primary">
                  Add New Student
                </CardTitle>
                <p className="text-xs text-muted-foreground">Click to add</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <button
              onClick={() => {
                setEditStudentData({
                  first_name: "",
                  last_name: "",
                  date_of_birth: "",
                  gender: "",
                  admission_no: "",
                  admission_date: "",
                  class_id: "",
                  section_id: "",
                });
                setShowAddModal(true);
              }}
              className="w-full h-12 bg-primary/10 text-primary rounded-hover hover:bg-primary/20 transition-colors"
            >
              + Add Student
            </button>
          </CardContent>
        </Card>
      </div>

      {/* Students Table */}
      <Card>
        <CardHeader className="pb-4">
          <h2 className="text-lg font-semibold">Student Directory</h2>
          <p className="text-sm text-muted-foreground">
            Manage your school's student records
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-1/4">Student Name</TableHead>
                  <TableHead className="w-1/6">Admission No</TableHead>
                  <TableHead className="w-1/6">Class</TableHead>
                  <TableHead className="w-1/6">Section</TableHead>
                  <TableHead className="w-1/6">Contact</TableHead>
                  <TableHead className="w-1/6">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.length > 0 ? (
                  students.map((student) => (
                    <TableRow key={student.id} className="hover:bg-muted/50">
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          {/* We don't have avatar, so just show initials or icon */}
                          <div className="h-8 w-8 bg-primary/20 rounded-lg flex items-center justify-center">
                            {/* Extract initials from full_name */}
                            const nameParts = student.full_name ? student.full_name.split(' ') : ['', ''];
                            const firstInitial = nameParts[0]?.[0] || '';
                            const lastInitial = nameParts[nameParts.length - 1]?.[0] || '';
                            {firstInitial}{lastInitial}
                          </div>
                          <div>
                            <p className="text-sm font-medium">{student.full_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {/* Age calculation */}
                              {student.date_of_birth ? (
                                `${new Date().getFullYear() - new Date(student.date_of_birth).getFullYear()} years`
                              ) : (
                                "Age N/A"
                              )}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono">{student.admission_no}</TableCell>
                      <TableCell>
                        {student.class ? student.class.name : "N/A"}
                      </TableCell>
                      <TableCell>
                        {student.section ? student.section.name : "N/A"}
                      </TableCell>
                      <TableCell>
                        {/* Contact info would come from parent relationships in a real app */}
                        <span className="text-xs text-muted-foreground">
                          Contact via portal
                        </span>
                      </TableCell>
                      <TableCell className="flex justify-end space-x-2">
                        {/* Edit Button */}
                        <button
                          onClick={() => populateEditForm(student)}
                          className="px-3 py-1 bg-primary/10 text-primary text-xs rounded-hover hover:bg-primary/20 transition-colors"
                        >
                          <Edit2 className="mr-1 h-3 w-3" /> Edit
                        </button>
                        {/* Delete Button */}
                        <button
                          onClick={() => handleDeleteStudent(student.id)}
                          className="px-3 py-1 bg-destructive/10 text-destructive text-xs rounded-hover hover:bg-destructive/20 transition-colors"
                        >
                          <Trash2 className="mr-1 h-3 w-3" /> Delete
                        </button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableHead colSpan={6} className="text-center py-4">
                      No students found. Click 'Add Student' to get started.
                    </TableHead>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Add Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-96 max-w-full p-6">
            <h2 className="text-xl font-bold mb-4">Add New Student</h2>
            <form onClick={e => e.stopPropagation()} className="space-y-4">
              {/* First Name */}
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">First Name</label>
                <input
                  type="text"
                  value={editStudentData.first_name}
                  onChange={(e) => setEditStudentData({...editStudentData, first_name: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Enter first name"
                  required
                />
              </div>

              {/* Last Name */}
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Last Name</label>
                <input
                  type="text"
                  value={editStudentData.last_name}
                  onChange={(e) => setEditStudentData({...editStudentData, last_name: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Enter last name"
                  required
                />
              </div>

              {/* Date of Birth */}
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={editStudentData.date_of_birth}
                  onChange={(e) => setEditStudentData({...editStudentData, date_of_birth: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>

              {/* Gender */}
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Gender</label>
                <select
                  value={editStudentData.gender}
                  onChange={(e) => setEditStudentData({...editStudentData, gender: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {/* Admission Date */}
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Admission Date</label>
                <input
                  type="date"
                  value={editStudentData.admission_date}
                  onChange={(e) => setEditStudentData({...editStudentData, admission_date: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2"
                />
              </div>

              {/* Admission Number */}
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Admission Number</label>
                <input
                  type="text"
                  value={editStudentData.admission_no}
                  onChange={(e) => setEditStudentData({...editStudentData, admission_no: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2"
                  placeholder="Enter admission number"
                  required
                />
              </div>

              {/* Class Dropdown */}
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Class</label>
                <select
                  value={editStudentData.class_id}
                  onChange={(e) => setEditStudentData({...editStudentData, class_id: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Select Class</option>
                  {classes.map(cls => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Section Dropdown */}
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Section</label>
                <select
                  value={editStudentData.section_id}
                  onChange={(e) => setEditStudentData({...editStudentData, section_id: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2"
                >
                  <option value="">Select Section</option>
                  {sections.map(sec => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-muted/50 text-muted-foreground hover:bg-muted/100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddStudent}
                  className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  Add Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Student Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-96 max-w-full p-6">
            <h2 className="text-xl font-bold mb-4">Edit Student</h2>
            <form onClick={e => e.stopPropagation()} className="space-y-4">
              {/* Same fields as add form */}
              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">First Name</label>
                <input
                  type="text"
                  value={editStudentData.first_name}
                  onChange={(e) => setEditStudentData({...editStudentData, first_name: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Enter first name"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Last Name</label>
                <input
                  type="text"
                  value={editStudentData.last_name}
                  onChange={(e) => setEditStudentData({...editStudentData, last_name: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Enter last name"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={editStudentData.date_of_birth}
                  onChange={(e) => setEditStudentData({...editStudentData, date_of_birth: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Gender</label>
                <select
                  value={editStudentData.gender}
                  onChange={(e) => setEditStudentData({...editStudentData, gender: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2"
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Admission Date</label>
                <input
                  type="date"
                  value={editStudentData.admission_date}
                  onChange={(e) => setEditStudentData({...editStudentData, admission_date: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Admission Number</label>
                <input
                  type="text"
                  value={editStudentData.admission_no}
                  onChange={(e) => setEditStudentData({...editStudentData, admission_no: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2"
                  placeholder="Enter admission number"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Class</label>
                <select
                  value={editStudentData.class_id}
                  onChange={(e) => setEditStudentData({...editStudentData, class_id: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Select Class</option>
                  {classes.map(cls => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium mb-1">Section</label>
                <select
                  value={editStudentData.section_id}
                  onChange={(e) => setEditStudentData({...editStudentData, section_id: e.target.value})}
                  className="w-full px-4 py-2 border border-border rounded-bg bg-muted/50 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2"
                >
                  <option value="">Select Section</option>
                  {sections.map(sec => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingStudentId(null);
                  }}
                  className="px-4 py-2 bg-muted/50 text-muted-foreground hover:bg-muted/100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpdateStudent}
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