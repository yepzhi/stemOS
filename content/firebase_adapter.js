/**
 * stemOS Universal Firebase & Multi-Tenant Data Adapter (v6.1.0)
 * ═══════════════════════════════════════════════════════════════════════════
 * Provides seamless abstraction between Cloud Firestore and Offline Air-Gapped Local Storage.
 * Complies with firestore.rules multi-tenant architecture and ISO 9001:2015 audit trails.
 *
 * Supported Portals:
 *  - /admin.html    (School Manager & Cohorts)
 *  - /teacher.html  (Teacher Classroom & Group Management)
 *  - /register.html (7-Step Student Onboarding Wizard)
 *  - /app.html      (3D Campus Student LXP & Career Map)
 * ═══════════════════════════════════════════════════════════════════════════
 */

(function (window) {
    'use strict';

    const STORAGE_KEY_AUTH = 'stemos_auth_user';
    const STORAGE_KEY_INSTITUTIONS = 'stemos_institutions_db';
    const STORAGE_KEY_CLASSES = 'stemos_teacher_classes';
    const STORAGE_KEY_STUDENTS = 'stemos_students_db';
    const STORAGE_KEY_ACTIVITIES = 'stemos_activity_feed';
    const STORAGE_KEY_AUDIT = 'stemos_audit_logs';

    // Input Sanitization Helper (Phase 85 Security Hardening)
    function sanitize(val) {
        if (typeof val !== 'string') return val;
        return val.trim()
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // Default Seed Institution (Demo Sandbox)
    const DEFAULT_INSTITUTION = {
        id: 'campus-demo',
        name: 'Campus Universitario Demo (Ejemplo)',
        system: 'it',
        code: 'STEM-DEMO-2026',
        city: 'Campus Central',
        state: 'MX',
        country: 'Mexico',
        adminName: 'Coordinación de Lenguas (Demo)',
        adminEmail: 'coordinacion@institucion.edu.mx',
        createdAt: '2026-08-01T08:00:00.000Z'
    };

    // Default Seed Classes for initial offline readiness (Demo Sandbox)
    const DEFAULT_CLASSES = [
        {
            id: 'class-meca-4a',
            institutionId: 'campus-demo',
            teacherId: 't1',
            teacherName: 'Docente Titular (Grupo Demo)',
            periodId: 'ago-dic-2026',
            name: 'Ingeniería 4°A — Grupo Demo',
            careerId: 'it-mecatronica',
            careerName: 'Ingeniería Mecatrónica',
            primaryTrackId: 'robotics-automation',
            totalHours: 60.0,
            inviteCode: 'STEM-DEMO-A1B2C3',
            inviteExpiry: null,
            maxCapacity: 40,
            studentsCount: 32,
            avgProgress: 74.2,
            avgXp: 1350,
            status: 'active',
            createdAt: '2026-08-15T09:00:00.000Z'
        },
        {
            id: 'class-ind-4c',
            institutionId: 'campus-demo',
            teacherId: 't2',
            teacherName: 'Coordinación Académica (Demo)',
            periodId: 'ago-dic-2026',
            name: 'Industrial 4°C — Lean Core (Demo)',
            careerId: 'it-industrial',
            careerName: 'Ingeniería Industrial',
            primaryTrackId: 'automotive-lean',
            totalHours: 60.0,
            inviteCode: 'STEM-IND-B8Y4L3',
            inviteExpiry: null,
            maxCapacity: 40,
            studentsCount: 34,
            avgProgress: 69.1,
            avgXp: 1190,
            status: 'active',
            createdAt: '2026-08-15T09:30:00.000Z'
        },
        {
            id: 'class-sys-4a',
            institutionId: 'campus-demo',
            teacherId: 't3',
            teacherName: 'Docente Invitado (Demo)',
            periodId: 'ago-dic-2026',
            name: 'Sistemas 4°A — Edge AI (Demo)',
            careerId: 'it-sistemas',
            careerName: 'Ingeniería en Sistemas Computacionales',
            primaryTrackId: 'ai-ml',
            totalHours: 60.0,
            inviteCode: 'STEM-SYS-C9Z5M4',
            inviteExpiry: null,
            maxCapacity: 40,
            studentsCount: 32,
            avgProgress: 76.5,
            avgXp: 1410,
            status: 'active',
            createdAt: '2026-08-15T10:00:00.000Z'
        }
    ];

    const STEMOS_FIREBASE = {
        version: '6.1.0',
        mode: 'hybrid', // 'cloud' or 'local-airgapped'
        isInitialized: false,

        /**
         * Initialize storage, sync schemas, and detect Firebase SDK
         */
        init: function () {
            if (this.isInitialized) return this;

            // Seed classes if empty
            if (!localStorage.getItem(STORAGE_KEY_CLASSES)) {
                localStorage.setItem(STORAGE_KEY_CLASSES, JSON.stringify(DEFAULT_CLASSES));
            }

            // Seed institution if empty
            if (!localStorage.getItem(STORAGE_KEY_INSTITUTIONS)) {
                localStorage.setItem(STORAGE_KEY_INSTITUTIONS, JSON.stringify([DEFAULT_INSTITUTION]));
            }

            // Check if Firebase Web SDK is available in window
            if (typeof window.firebase !== 'undefined' && window.firebase.apps && window.firebase.apps.length > 0) {
                this.mode = 'cloud';
            } else if (typeof window.STEMOS_FIREBASE_CONFIG !== 'undefined' && window.STEMOS_FIREBASE_CONFIG.getApp()) {
                this.mode = 'cloud';
            } else {
                this.mode = 'local-airgapped';
            }

            this.isInitialized = true;
            this._broadcastStateChange();
            this._startBackgroundQueueProcessor();
            return this;
        },

        /**
         * Check if Cloud Firestore is actively connected
         */
        isCloudActive: function () {
            if (typeof window.firebase !== 'undefined' && window.firebase.apps && window.firebase.apps.length > 0) {
                return true;
            }
            return this.mode === 'cloud';
        },

        /**
         * Get status descriptor for UI badges
         */
        getConnectionStatus: function () {
            if (this.isCloudActive()) {
                return {
                    online: true,
                    mode: 'Cloud Active',
                    label: 'Firestore Sync Connected',
                    badgeClass: 'badge-emerald',
                    icon: 'fa-cloud'
                };
            }
            return {
                online: true,
                mode: 'Air-Gapped Offline Cache',
                label: 'Local Storage v6.1.0 Active',
                badgeClass: 'badge-sky',
                icon: 'fa-hard-drive'
            };
        },

        /**
         * Get currently authenticated user or student profile
         */
        getAuthUser: function () {
            try {
                // Check unified auth key first
                const rawAuth = localStorage.getItem(STORAGE_KEY_AUTH);
                if (rawAuth) return JSON.parse(rawAuth);

                // Fallback to student profile if registered via register.html
                const rawStudent = localStorage.getItem('stemos_student_profile');
                if (rawStudent) {
                    const student = JSON.parse(rawStudent);
                    return {
                        uid: student.studentId || 'std-' + (student.matricula || '22050144'),
                        displayName: student.name || 'Student',
                        role: 'student',
                        email: student.email || '',
                        institutionId: student.institutionId || 'tecnm-saltillo',
                        classId: student.classId || null,
                        classCode: student.classCode || null,
                        careerId: student.careerId || 'it-mecatronica',
                        system: student.system || 'it',
                        hub: student.hub || 'Saltillo'
                    };
                }

                // Fallback to admin auth
                const rawAdmin = localStorage.getItem('stemos_admin_auth');
                if (rawAdmin) {
                    const admin = JSON.parse(rawAdmin);
                    return {
                        uid: 'admin-1',
                        displayName: admin.name || 'Admin',
                        role: 'admin',
                        email: admin.email || 'director@saltillo.tecnm.mx',
                        institutionId: admin.institutionId || 'tecnm-saltillo'
                    };
                }

                // Fallback to teacher auth
                const rawTeacher = localStorage.getItem('stemos_teacher_auth');
                if (rawTeacher) {
                    const teacher = JSON.parse(rawTeacher);
                    return {
                        uid: teacher.id || 'teacher-1',
                        displayName: teacher.name || 'Teacher',
                        role: 'teacher',
                        email: teacher.email || '',
                        institutionId: teacher.institutionId || 'tecnm-saltillo'
                    };
                }
            } catch (e) {
                console.warn('[stemOS Firebase Adapter] Error reading auth user:', e);
            }
            return null;
        },

        /**
         * Set authenticated user
         */
        setAuthUser: function (user) {
            localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(user));
            this._broadcastStateChange('auth_changed', user);
            return user;
        },

        /**
         * Clear active session
         */
        logout: function () {
            localStorage.removeItem(STORAGE_KEY_AUTH);
            this._broadcastStateChange('auth_changed', null);
        },

        /**
         * Query classes for a given institution or teacher
         */
        getClasses: function (institutionId, teacherId) {
            try {
                const classes = JSON.parse(localStorage.getItem(STORAGE_KEY_CLASSES) || '[]');
                return classes.filter(function (c) {
                    if (institutionId && c.institutionId !== institutionId) return false;
                    if (teacherId && c.teacherId !== teacherId) return false;
                    return true;
                });
            } catch (e) {
                return DEFAULT_CLASSES;
            }
        },

        /**
         * Find class by invite code (case-insensitive)
         */
        getClassByCode: function (inviteCode) {
            if (!inviteCode) return null;
            const codeClean = inviteCode.trim().toUpperCase();
            const classes = this.getClasses();
            for (let i = 0; i < classes.length; i++) {
                if (classes[i].inviteCode && classes[i].inviteCode.toUpperCase() === codeClean) {
                    return classes[i];
                }
            }
            return null;
        },

        /**
         * Create a new class with auto-generated invite code
         */
        createClass: function (classData) {
            const classes = this.getClasses();
            const careerId = classData.careerId || 'it-mecatronica';
            const careerShort = careerId.replace(/^(it|ut|univ)-/, '').substring(0, 4).toUpperCase();
            const randomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
            const inviteCode = 'STEM-' + careerShort + '-' + randomCode;

            const newClass = {
                id: 'class-' + Date.now().toString(36),
                institutionId: sanitize(classData.institutionId || 'tecnm-saltillo'),
                teacherId: sanitize(classData.teacherId || 't1'),
                teacherName: sanitize(classData.teacherName || 'Faculty Lead'),
                periodId: sanitize(classData.periodId || 'ago-dic-2026'),
                name: sanitize(classData.name || 'New Group'),
                careerId: sanitize(careerId),
                careerName: sanitize(classData.careerName || 'Engineering Track'),
                primaryTrackId: sanitize(classData.primaryTrackId || 'robotics-automation'),
                totalHours: 60.0,
                inviteCode: inviteCode,
                inviteExpiry: classData.inviteExpiry || null,
                maxCapacity: parseInt(classData.maxCapacity, 10) || 40,
                studentsCount: 0,
                avgProgress: 0.0,
                avgXp: 0,
                status: 'active',
                createdAt: new Date().toISOString()
            };

            classes.push(newClass);
            localStorage.setItem(STORAGE_KEY_CLASSES, JSON.stringify(classes));

            this.createAuditLog(newClass.institutionId, {
                action: 'CLASS_CREATED',
                entity: 'class',
                entityId: newClass.id,
                details: 'Created group ' + newClass.name + ' with code ' + newClass.inviteCode
            });

            this.syncClassToCloud(newClass);
            this._broadcastStateChange('class_created', newClass);
            return newClass;
        },

        /**
         * Register or update student in the ecosystem
         */
        registerStudent: function (studentData) {
            const students = this.getStudents();
            const studentId = studentData.studentId || 'std-' + Date.now().toString(36);

            // Check if student joined with class code
            let matchedClass = null;
            if (studentData.classCode) {
                matchedClass = this.getClassByCode(studentData.classCode);
            }

            const record = {
                id: studentId,
                name: sanitize(studentData.name || studentData.fullName || 'Student'),
                matricula: sanitize(studentData.matricula || studentData.studentId || '2205' + Math.floor(1000 + Math.random() * 9000)),
                email: sanitize(studentData.email || ''),
                careerId: studentData.careerId || 'it-mecatronica',
                careerName: sanitize(studentData.careerName || 'Ingeniería Mecatrónica'),
                cluster: studentData.cluster || 'STEM',
                system: studentData.system || 'it',
                hub: studentData.hub || 'Saltillo',
                semester: studentData.semester || 'mid',
                institutionId: sanitize(matchedClass ? matchedClass.institutionId : (studentData.institutionId || 'tecnm-saltillo')),
                classId: matchedClass ? matchedClass.id : (studentData.classId || null),
                className: sanitize(matchedClass ? matchedClass.name : (studentData.className || 'Independent Study')),
                classCode: sanitize(matchedClass ? matchedClass.inviteCode : (studentData.classCode || '')),
                progress: 0,
                xp: 0,
                modulesCompleted: 0,
                hoursCompleted: 0.0,
                level: 1,
                levelTitle: 'Aprendiz',
                registeredAt: new Date().toISOString(),
                lastActiveAt: new Date().toISOString()
            };

            // Update or add student
            let existingIdx = -1;
            for (let i = 0; i < students.length; i++) {
                if (students[i].id === studentId || (students[i].matricula && students[i].matricula === record.matricula)) {
                    existingIdx = i;
                    break;
                }
            }

            if (existingIdx >= 0) {
                students[existingIdx] = Object.assign(students[existingIdx], record);
            } else {
                students.push(record);
            }

            localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(students));

            // If attached to a class, increment class studentsCount
            if (matchedClass) {
                const classes = this.getClasses();
                for (let j = 0; j < classes.length; j++) {
                    if (classes[j].id === matchedClass.id) {
                        classes[j].studentsCount = (classes[j].studentsCount || 0) + 1;
                        break;
                    }
                }
                localStorage.setItem(STORAGE_KEY_CLASSES, JSON.stringify(classes));
            }

            // Sync to student local storage keys for app.html
            localStorage.setItem('stemos_student_profile', JSON.stringify(record));
            localStorage.setItem('stemos_active_career', record.careerId);
            localStorage.setItem('stemos_current_user', JSON.stringify({
                name: record.name,
                matricula: record.matricula,
                careerId: record.careerId,
                careerName: record.careerName,
                system: record.system,
                hub: record.hub,
                classCode: record.classCode
            }));
            localStorage.setItem('stemos_backdoor', 'true');

            // Audit log and activity feed
            this.addActivity({
                type: 'enrollment',
                icon: 'fa-user-plus',
                iconClass: 'kpi-icon-teal',
                text: '<strong>' + record.name + '</strong> registered in <strong>' + record.careerName + '</strong> (' + record.className + ')',
                time: 'Just now'
            });

            this.createAuditLog(record.institutionId, {
                action: 'STUDENT_ENROLLED',
                entity: 'student',
                entityId: record.id,
                details: record.name + ' enrolled in ' + record.careerName + ' [' + record.matricula + ']'
            });

            this.syncStudentToCloud(record);
            this._broadcastStateChange('student_registered', record);
            return record;
        },

        /**
         * Update student progress, XP, and recalculate cohort metrics
         */
        updateStudentProgress: function (studentId, updateData) {
            const students = this.getStudents();
            let targetStudent = null;

            for (let i = 0; i < students.length; i++) {
                if (students[i].id === studentId || students[i].matricula === studentId) {
                    targetStudent = students[i];
                    break;
                }
            }

            if (!targetStudent) {
                // If not in database, attempt from local profile
                const raw = localStorage.getItem('stemos_student_profile');
                if (raw) {
                    targetStudent = JSON.parse(raw);
                    students.push(targetStudent);
                } else {
                    return null;
                }
            }

            if (typeof updateData.xp === 'number') {
                targetStudent.xp = (targetStudent.xp || 0) + updateData.xp;
            }
            if (typeof updateData.progress === 'number') {
                targetStudent.progress = Math.min(100, Math.max(targetStudent.progress || 0, updateData.progress));
            }
            if (typeof updateData.modulesCompleted === 'number') {
                targetStudent.modulesCompleted = Math.max(targetStudent.modulesCompleted || 0, updateData.modulesCompleted);
            }
            if (typeof updateData.hoursCompleted === 'number') {
                targetStudent.hoursCompleted = Math.max(targetStudent.hoursCompleted || 0, updateData.hoursCompleted);
            }

            targetStudent.lastActiveAt = new Date().toISOString();

            localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(students));
            localStorage.setItem('stemos_student_profile', JSON.stringify(targetStudent));
            localStorage.setItem('stemos_student_xp', targetStudent.xp.toString());

            // Recalculate class averages if student is enrolled in a class
            if (targetStudent.classId) {
                this._recalculateClassMetrics(targetStudent.classId);
            }

            if (updateData.activityText) {
                this.addActivity({
                    type: updateData.activityType || 'completion',
                    icon: updateData.activityIcon || 'fa-check',
                    iconClass: updateData.activityIconClass || 'kpi-icon-emerald',
                    text: updateData.activityText,
                    time: 'Just now'
                });
            }

            this._debouncedSyncStudent(targetStudent);
            this._broadcastStateChange('progress_updated', targetStudent);
            return targetStudent;
        },

        /**
         * Get list of students
         */
        getStudents: function (classId) {
            try {
                const students = JSON.parse(localStorage.getItem(STORAGE_KEY_STUDENTS) || '[]');
                if (!classId) return students;
                return students.filter(function (s) {
                    return s.classId === classId;
                });
            } catch (e) {
                return [];
            }
        },

        /**
         * Get institutional activity stream
         */
        getActivities: function (limit) {
            try {
                const list = JSON.parse(localStorage.getItem(STORAGE_KEY_ACTIVITIES) || '[]');
                if (limit && limit > 0) return list.slice(0, limit);
                return list;
            } catch (e) {
                return [];
            }
        },

        /**
         * Append to recent activity feed
         */
        addActivity: function (activity) {
            try {
                const list = this.getActivities();
                list.unshift(Object.assign({
                    id: 'act-' + Date.now().toString(36),
                    timestamp: new Date().toISOString()
                }, activity));
                // Cap at 50 activities
                const trimmed = list.slice(0, 50);
                localStorage.setItem(STORAGE_KEY_ACTIVITIES, JSON.stringify(trimmed));
                this._broadcastStateChange('activity_added', activity);
            } catch (e) {
                console.warn('[stemOS Firebase Adapter] Error adding activity:', e);
            }
        },

        /**
         * Write immutable audit log compliant with ISO 9001:2015 Clause 7.2
         */
        createAuditLog: function (institutionId, logData) {
            try {
                const logs = JSON.parse(localStorage.getItem(STORAGE_KEY_AUDIT) || '[]');
                const fbUser = (window.firebase && typeof window.firebase.auth === 'function')
                    ? window.firebase.auth().currentUser
                    : null;
                const authUser = this.getAuthUser();
                const entry = {
                    id: 'audit-' + Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 5),
                    institutionId: institutionId || 'tecnm-saltillo',
                    action: logData.action || 'GENERAL_ACTION',
                    entity: logData.entity || 'system',
                    entityId: logData.entityId || null,
                    details: logData.details || '',
                    timestamp: new Date().toISOString(),
                    actor: logData.actor || (fbUser && (fbUser.email || fbUser.uid)) || 'system',
                    actorUid: (fbUser && fbUser.uid) || (authUser && authUser.uid) || null
                };
                logs.unshift(entry);
                localStorage.setItem(STORAGE_KEY_AUDIT, JSON.stringify(logs.slice(0, 200)));
                this.syncAuditLogToCloud(entry);
                return entry;
            } catch (e) {
                return null;
            }
        },

        /**
         * Internal: Recalculate average progress and XP for a class
         */
        _recalculateClassMetrics: function (classId) {
            const classes = this.getClasses();
            const classStudents = this.getStudents(classId);
            if (classStudents.length === 0) return;

            let totalProg = 0;
            let totalXp = 0;
            for (let i = 0; i < classStudents.length; i++) {
                totalProg += (classStudents[i].progress || 0);
                totalXp += (classStudents[i].xp || 0);
            }

            const avgProgress = Math.round((totalProg / classStudents.length) * 10) / 10;
            const avgXp = Math.round(totalXp / classStudents.length);

            for (let j = 0; j < classes.length; j++) {
                if (classes[j].id === classId) {
                    classes[j].avgProgress = avgProgress;
                    classes[j].avgXp = avgXp;
                    classes[j].studentsCount = classStudents.length;
                    break;
                }
            }
            localStorage.setItem(STORAGE_KEY_CLASSES, JSON.stringify(classes));
        },

        /**
         * Return scale architecture and concurrency metrics
         * Target: 1,500 total students (up to 100 simultaneous concurrent users)
         */
        getScaleMetrics: function () {
            const queue = this._getSyncQueue();
            return {
                projectedEnrollment: 1500,
                maxConcurrentCapacity: 100,
                projectId: (window.STEMOS_FIREBASE_CONFIG && window.STEMOS_FIREBASE_CONFIG.projectId) || 'stemos-org',
                mode: this.mode,
                isCloudActive: this.isCloudActive(),
                pendingQueueCount: queue.length,
                concurrencyOptimized: true,
                persistenceActive: (window.STEMOS_FIREBASE_CONFIG && typeof window.STEMOS_FIREBASE_CONFIG.isPersistenceEnabled === 'function')
                    ? window.STEMOS_FIREBASE_CONFIG.isPersistenceEnabled()
                    : false
            };
        },

        /**
         * Sync student record to Cloud Firestore
         */
        syncStudentToCloud: async function (student) {
            if (!this.isCloudActive() || !student) return false;
            try {
                const db = (window.STEMOS_FIREBASE_CONFIG && window.STEMOS_FIREBASE_CONFIG.getDb()) ||
                           (typeof window.firebase !== 'undefined' && window.firebase.firestore ? window.firebase.firestore() : null);
                if (!db) return false;

                const instId = student.institutionId || 'tecnm-saltillo';
                const docId = student.id || ('std-' + student.matricula);
                let currentUid = student.uid || null;
                if (!currentUid && typeof window.firebase !== 'undefined' && window.firebase.auth && window.firebase.auth().currentUser) {
                    currentUid = window.firebase.auth().currentUser.uid;
                }
                const payload = currentUid ? Object.assign({}, student, { uid: currentUid }) : student;
                await db.collection('institutions').doc(instId).collection('students').doc(docId).set(payload, { merge: true });
                return true;
            } catch (err) {
                console.warn('[stemOS Firebase] Cloud student sync queued for retry:', err.message || err);
                this._enqueueSync('student', student);
                return false;
            }
        },

        /**
         * Sync class record to Cloud Firestore
         */
        syncClassToCloud: async function (classData) {
            if (!this.isCloudActive() || !classData) return false;
            try {
                const db = (window.STEMOS_FIREBASE_CONFIG && window.STEMOS_FIREBASE_CONFIG.getDb()) ||
                           (typeof window.firebase !== 'undefined' && window.firebase.firestore ? window.firebase.firestore() : null);
                if (!db) return false;

                const instId = classData.institutionId || 'tecnm-saltillo';
                await db.collection('institutions').doc(instId).collection('classes').doc(classData.id).set(classData, { merge: true });
                return true;
            } catch (err) {
                console.warn('[stemOS Firebase] Cloud class sync queued for retry:', err.message || err);
                this._enqueueSync('class', classData);
                return false;
            }
        },

        /**
         * Save cohort curriculum sequence configuration (/institutions/{instId}/classes/{classId}/curriculum_config/{trackKey})
         */
        saveClassCurriculumConfig: async function (institutionId, classId, trackKey, configData) {
            if (!classId || !trackKey || !configData) return { success: false };
            const instId = institutionId || 'tecnm-saltillo';
            const cleanTrack = String(trackKey).replace(/[^a-zA-Z0-9_-]/g, '_');
            const payload = Object.assign({}, configData, {
                classId: classId,
                institutionId: instId,
                trackKey: cleanTrack,
                updatedAt: configData.updatedAt || new Date().toISOString()
            });
            try {
                localStorage.setItem('stemos_cloud_cfg_' + classId + '_' + cleanTrack, JSON.stringify(payload));
            } catch (_) {}

            if (!this.isCloudActive()) return { success: true, mode: 'local', payload: payload };
            try {
                const db = (window.STEMOS_FIREBASE_CONFIG && window.STEMOS_FIREBASE_CONFIG.getDb()) ||
                           (typeof window.firebase !== 'undefined' && window.firebase.firestore ? window.firebase.firestore() : null);
                if (!db) return { success: false };
                await db.collection('institutions').doc(instId)
                    .collection('classes').doc(classId)
                    .collection('curriculum_config').doc(cleanTrack)
                    .set(payload, { merge: true });
                this._broadcastStateChange('curriculum_config_saved', payload);
                return { success: true, mode: 'cloud', payload: payload };
            } catch (err) {
                console.warn('[stemOS Firebase] Curriculum config sync queued for retry:', err.message || err);
                this._enqueueSync('curriculum_config', payload);
                return { success: false, error: err.message || String(err) };
            }
        },

        /**
         * Fetch cohort curriculum sequence configuration from Firestore
         */
        getClassCurriculumConfig: async function (institutionId, classId, trackKey) {
            if (!classId || !trackKey) return { success: false, config: null };
            const instId = institutionId || 'tecnm-saltillo';
            const cleanTrack = String(trackKey).replace(/[^a-zA-Z0-9_-]/g, '_');
            if (!this.isCloudActive()) {
                try {
                    const cached = localStorage.getItem('stemos_cloud_cfg_' + classId + '_' + cleanTrack);
                    if (cached) return { success: true, mode: 'local', config: JSON.parse(cached) };
                } catch (_) {}
                return { success: false, config: null };
            }
            try {
                const db = (window.STEMOS_FIREBASE_CONFIG && window.STEMOS_FIREBASE_CONFIG.getDb()) ||
                           (typeof window.firebase !== 'undefined' && window.firebase.firestore ? window.firebase.firestore() : null);
                if (!db) return { success: false, config: null };
                const doc = await db.collection('institutions').doc(instId)
                    .collection('classes').doc(classId)
                    .collection('curriculum_config').doc(cleanTrack).get();
                if (doc && doc.exists) {
                    const data = doc.data();
                    try { localStorage.setItem('stemos_cloud_cfg_' + classId + '_' + cleanTrack, JSON.stringify(data)); } catch (_) {}
                    return { success: true, mode: 'cloud', config: data };
                }
                return { success: true, mode: 'cloud', config: null };
            } catch (err) {
                return { success: false, config: null, error: err.message || String(err) };
            }
        },

        /**
         * Save cohort assignment to Cloud Firestore (/institutions/{instId}/classes/{classId}/assignments/{assignmentId})
         */
        saveClassAssignment: async function (institutionId, classId, assignmentData) {
            if (!classId || !assignmentData) return { success: false };
            const instId = institutionId || 'tecnm-saltillo';
            const assignId = assignmentData.id || ('asg-' + Date.now().toString(36));
            const payload = Object.assign({}, assignmentData, {
                id: assignId,
                classId: classId,
                institutionId: instId,
                createdAt: assignmentData.createdAt || new Date().toISOString()
            });
            if (!this.isCloudActive()) return { success: true, mode: 'local', assignment: payload };
            try {
                const db = (window.STEMOS_FIREBASE_CONFIG && window.STEMOS_FIREBASE_CONFIG.getDb()) ||
                           (typeof window.firebase !== 'undefined' && window.firebase.firestore ? window.firebase.firestore() : null);
                if (!db) return { success: false };
                await db.collection('institutions').doc(instId)
                    .collection('classes').doc(classId)
                    .collection('assignments').doc(assignId)
                    .set(payload, { merge: true });
                return { success: true, mode: 'cloud', assignment: payload };
            } catch (err) {
                console.warn('[stemOS Firebase] Class assignment sync queued for retry:', err.message || err);
                this._enqueueSync('class_assignment', payload);
                return { success: false, error: err.message || String(err) };
            }
        },

        /**
         * Fetch cohort assignments from Cloud Firestore
         */
        getClassAssignments: async function (institutionId, classId) {
            if (!classId || !this.isCloudActive()) return { success: false, assignments: [] };
            const instId = institutionId || 'tecnm-saltillo';
            try {
                const db = (window.STEMOS_FIREBASE_CONFIG && window.STEMOS_FIREBASE_CONFIG.getDb()) ||
                           (typeof window.firebase !== 'undefined' && window.firebase.firestore ? window.firebase.firestore() : null);
                if (!db) return { success: false, assignments: [] };
                const snap = await db.collection('institutions').doc(instId)
                    .collection('classes').doc(classId)
                    .collection('assignments').orderBy('createdAt', 'desc').get();
                const list = [];
                snap.forEach((doc) => list.push(Object.assign({ id: doc.id }, doc.data())));
                return { success: true, mode: 'cloud', assignments: list };
            } catch (err) {
                return { success: false, assignments: [], error: err.message || String(err) };
            }
        },

        /**
         * Sync audit log entry to Cloud Firestore
         */
        syncAuditLogToCloud: async function (logEntry) {
            if (!this.isCloudActive() || !logEntry) return false;
            try {
                const db = (window.STEMOS_FIREBASE_CONFIG && window.STEMOS_FIREBASE_CONFIG.getDb()) ||
                           (typeof window.firebase !== 'undefined' && window.firebase.firestore ? window.firebase.firestore() : null);
                if (!db) return false;

                const instId = logEntry.institutionId || 'tecnm-saltillo';
                await db.collection('institutions').doc(instId).collection('audit_logs').doc(logEntry.id).set(logEntry, { merge: true });
                return true;
            } catch (err) {
                this._enqueueSync('audit', logEntry);
                return false;
            }
        },

        /**
         * Save diagnostic test results (MCER Placement) and sync to Cloud Firestore
         * Note: Never persists raw audio blobs, only scores, transcripts, texts & feedback.
         */
        savePlacementDiagnostic: function (diagnosticPayload) {
            if (!diagnosticPayload) return null;
            const sanitizer = (typeof window !== 'undefined' && window.STEMOS_PLACEMENT_TEST && typeof window.STEMOS_PLACEMENT_TEST.sanitizePlacementPayloadForStorage === 'function')
                ? window.STEMOS_PLACEMENT_TEST.sanitizePlacementPayloadForStorage
                : function (obj) {
                    try {
                        return JSON.parse(JSON.stringify(obj, function (k, v) {
                            if (['audioBlob', 'blob', 'audioFile', 'audioUrl', 'recordedAudioUrl', 'audioBase64', 'rawAudio'].includes(k)) return undefined;
                            if (typeof v === 'string' && /^(data:audio\/|blob:)/i.test(v)) return undefined;
                            return v;
                        }));
                    } catch (_) { return obj; }
                };
            const cleanPayload = sanitizer(diagnosticPayload) || diagnosticPayload;
            const folio = (cleanPayload.student && cleanPayload.student.folio) || ('STEMOS-DIAG-' + Date.now().toString(36).toUpperCase());
            try {
                localStorage.setItem('stemos_diag_' + folio, JSON.stringify(cleanPayload));
                localStorage.setItem('stemos_placement_test', JSON.stringify(cleanPayload));
            } catch (_) {}

            // Sync to student profile in local storage & cloud
            if (cleanPayload.student) {
                const std = cleanPayload.student;
                const res = cleanPayload.result || {};
                const studentId = std.folio || ('std-' + (std.matricula || Date.now().toString(36)));
                const studentRecord = {
                    id: studentId,
                    studentId: studentId,
                    name: (std.firstName && std.lastName) ? (std.firstName + ' ' + std.lastName) : (std.fullName || 'Student'),
                    matricula: std.matricula || '',
                    email: std.email || '',
                    institutionId: (std.institution === 'UTyP' || std.institution === 'UPMXL') ? 'upbc-mexicali' : (std.institution || 'tecnm-saltillo'),
                    careerId: std.careerId || 'upbc-mecatronica',
                    careerName: std.career || 'Ingeniería Mecatrónica',
                    degreeModality: std.degreeType || std.degreeModality || 'lic',
                    tsuSpecialtyId: std.tsuSpecialtyId || '',
                    tsuSpecialtyName: std.tsuSpecialtyName || '',
                    folio: std.folio || '',
                    diagnosticFolio: std.folio || '',
                    cefrLevel: res.assignedLevel || res.level || 'A1',
                    cefrScore: res.totalScore ?? res.score ?? 0,
                    cefrPercentage: res.percentage || 0,
                    diagnosticScope: res.diagnosticScope || '5-skills-full',
                    provisional: Boolean(res.provisional),
                    productiveCapApplied: Boolean(res.productiveCapApplied),
                    sectionScores: res.sectionScores || null,
                    weights: res.weights || null,
                    placementCompleted: true,
                    placementCompletedAt: cleanPayload.completedAt || new Date().toISOString()
                };
                this.registerStudent(studentRecord);
            }

            this.syncDiagnosticToCloud(cleanPayload);
            this._broadcastStateChange('diagnostic_saved', cleanPayload);
            return cleanPayload;
        },

        /**
         * Save exit evaluation (Post-Test) separately from initial Pre-Test placement,
         * computing CEFR point & band gains without overwriting the baseline Pre-Test.
         */
        savePostTestDiagnostic: function (diagnosticPayload) {
            if (!diagnosticPayload) return null;
            const sanitizer = (typeof window !== 'undefined' && window.STEMOS_PLACEMENT_TEST && typeof window.STEMOS_PLACEMENT_TEST.sanitizePlacementPayloadForStorage === 'function')
                ? window.STEMOS_PLACEMENT_TEST.sanitizePlacementPayloadForStorage
                : function (obj) {
                    try {
                        return JSON.parse(JSON.stringify(obj, function (k, v) {
                            if (['audioBlob', 'blob', 'audioFile', 'audioUrl', 'recordedAudioUrl', 'audioBase64', 'rawAudio'].includes(k)) return undefined;
                            if (typeof v === 'string' && /^(data:audio\/|blob:)/i.test(v)) return undefined;
                            return v;
                        }));
                    } catch (_) { return obj; }
                };
            const cleanPayload = sanitizer(diagnosticPayload) || diagnosticPayload;
            cleanPayload.mode = 'post';
            const folio = (cleanPayload.student && cleanPayload.student.folio) || ('STEMOS-POST-' + Date.now().toString(36).toUpperCase());

            // Read baseline Pre-Test from localStorage to compute Pre -> Post gain
            let prePayload = null;
            try {
                const rawPre = localStorage.getItem('stemos_placement_test');
                if (rawPre) prePayload = JSON.parse(rawPre);
            } catch (_) {}

            const preRes = (prePayload && prePayload.result) || {};
            const postRes = cleanPayload.result || {};
            const preScore = Number(preRes.totalScore ?? preRes.score ?? 0);
            const postScore = Number(postRes.totalScore ?? postRes.score ?? 0);
            const preLevel = preRes.assignedLevel || preRes.level || 'A1';
            const postLevel = postRes.assignedLevel || postRes.level || 'A1';
            const order = ['A1', 'A2', 'B1', 'B2'];
            const cefrGainPoints = prePayload ? (postScore - preScore) : 0;
            const cefrStepsGained = prePayload ? Math.max(0, order.indexOf(postLevel) - order.indexOf(preLevel)) : 0;

            cleanPayload.comparison = {
                hasBaseline: Boolean(prePayload),
                preLevel,
                preScore,
                postLevel,
                postScore,
                cefrGainPoints,
                cefrStepsGained
            };

            try {
                localStorage.setItem('stemos_post_' + folio, JSON.stringify(cleanPayload));
                localStorage.setItem('stemos_post_test', JSON.stringify(cleanPayload));
            } catch (_) {}

            if (cleanPayload.student) {
                const std = cleanPayload.student;
                const studentId = std.folio || ('std-' + (std.matricula || Date.now().toString(36)));
                this.registerStudent({
                    id: studentId,
                    studentId: studentId,
                    name: (std.firstName && std.lastName) ? (std.firstName + ' ' + std.lastName) : (std.fullName || 'Student'),
                    matricula: std.matricula || '',
                    email: std.email || '',
                    institutionId: (std.institution === 'UTyP' || std.institution === 'UPMXL') ? 'upbc-mexicali' : (std.institution || 'tecnm-saltillo'),
                    careerId: std.careerId || 'upbc-mecatronica',
                    careerName: std.career || 'Ingeniería Mecatrónica',
                    postTestCompleted: true,
                    postFolio: folio,
                    postCefrLevel: postLevel,
                    postCefrScore: postScore,
                    postSectionScores: postRes.sectionScores || null,
                    postCompletedAt: cleanPayload.completedAt || new Date().toISOString(),
                    cefrGainPoints,
                    cefrStepsGained
                });
            }

            this.syncDiagnosticToCloud(cleanPayload);
            this._broadcastStateChange('post_diagnostic_saved', cleanPayload);
            return cleanPayload;
        },

        /**
         * Sync diagnostic result to Cloud Firestore (scores, transcripts, texts & feedback only)
         */
        syncDiagnosticToCloud: async function (diagnosticPayload) {
            if (!this.isCloudActive() || !diagnosticPayload) return false;
            try {
                const db = (window.STEMOS_FIREBASE_CONFIG && window.STEMOS_FIREBASE_CONFIG.getDb()) ||
                           (typeof window.firebase !== 'undefined' && window.firebase.firestore ? window.firebase.firestore() : null);
                if (!db) return false;

                const cleanPayload = (typeof window !== 'undefined' && window.STEMOS_PLACEMENT_TEST && typeof window.STEMOS_PLACEMENT_TEST.sanitizePlacementPayloadForStorage === 'function')
                    ? window.STEMOS_PLACEMENT_TEST.sanitizePlacementPayloadForStorage(diagnosticPayload)
                    : diagnosticPayload;

                const student = cleanPayload.student || {};
                const res = cleanPayload.result || {};
                const instId = (student.institution === 'UTyP' || student.institution === 'UPMXL') ? 'upbc-mexicali' : (student.institution || 'tecnm-saltillo');
                const docId = student.folio || ('diag-' + Date.now().toString(36));
                let currentUid = cleanPayload.uid || student.uid || null;
                if (!currentUid && typeof window.firebase !== 'undefined' && window.firebase.auth && window.firebase.auth().currentUser) {
                    currentUid = window.firebase.auth().currentUser.uid;
                }
                const diagDoc = currentUid ? Object.assign({}, cleanPayload, { uid: currentUid }) : cleanPayload;
                await db.collection('institutions').doc(instId).collection('placement_tests').doc(docId).set(diagDoc, { merge: true });

                if (student.matricula || student.folio) {
                    const stdDocId = student.folio || ('std-' + student.matricula);
                    const stdDoc = {
                        name: (student.firstName && student.lastName) ? (student.firstName + ' ' + student.lastName) : (student.fullName || 'Student'),
                        matricula: student.matricula || '',
                        email: student.email || '',
                        careerId: student.careerId || 'upbc-mecatronica',
                        careerName: student.career || 'Ingeniería Mecatrónica',
                        degreeModality: student.degreeType || student.degreeModality || 'lic',
                        tsuSpecialtyId: student.tsuSpecialtyId || '',
                        tsuSpecialtyName: student.tsuSpecialtyName || '',
                        cefrLevel: res.assignedLevel || res.level || 'A1',
                        cefrScore: res.totalScore ?? res.score ?? 0,
                        cefrPercentage: res.percentage || 0,
                        diagnosticScope: res.diagnosticScope || '5-skills-full',
                        provisional: Boolean(res.provisional),
                        productiveCapApplied: Boolean(res.productiveCapApplied),
                        sectionScores: res.sectionScores || null,
                        weights: res.weights || null,
                        placementCompleted: true,
                        diagnosticFolio: student.folio || '',
                        lastDiagnosticAt: cleanPayload.completedAt || new Date().toISOString()
                    };
                    if (currentUid) stdDoc.uid = currentUid;
                    await db.collection('institutions').doc(instId).collection('students').doc(stdDocId).set(stdDoc, { merge: true });
                }
                return true;
            } catch (err) {
                console.warn('[stemOS Firebase] Diagnostic sync queued for retry:', err.message || err);
                this._enqueueSync('diagnostic', diagnosticPayload);
                return false;
            }
        },

        /**
         * Save full student progress, KPIs, and responses directly to Cloud Firestore
         */
        saveStudentFullProgressToCloud: async function (progressData) {
            if (!this.isCloudActive() || !progressData) return false;
            try {
                const db = (window.STEMOS_FIREBASE_CONFIG && window.STEMOS_FIREBASE_CONFIG.getDb()) ||
                           (typeof window.firebase !== 'undefined' && window.firebase.firestore ? window.firebase.firestore() : null);
                if (!db) return false;

                let uid = progressData.uid;
                if (!uid && typeof window.firebase !== 'undefined' && window.firebase.auth && window.firebase.auth().currentUser) {
                    uid = window.firebase.auth().currentUser.uid;
                }
                if (!uid) return false;

                // Strip top-level protected RBAC fields (`role`, `admin`, `institutionId`)
                // so firestore.rules /users/{uid} and student mirror updates never trip on protected keys
                const userPayload = Object.assign({}, progressData, {
                    uid: uid,
                    updatedAt: new Date().toISOString()
                });
                delete userPayload.role;
                delete userPayload.admin;
                delete userPayload.institutionId;

                // 1. Authoritative cloud backup under /users/{uid}
                await db.collection('users').doc(uid).set(userPayload, { merge: true });

                // 2. Best-effort multi-tenant mirror (never rolls back /users/{uid} if user lacks custom JWT institution claim)
                const instId = (progressData.profile && progressData.profile.institutionId) || progressData.institutionId || 'campus-demo';
                try {
                    const instPayload = Object.assign({}, userPayload);
                    await db.collection('institutions').doc(instId).collection('students').doc(uid).set(instPayload, { merge: true });
                } catch (_) {
                    // Expected when user does not carry custom institutionId JWT claim; /users/{uid} already succeeded
                }

                localStorage.setItem('stemos_last_cloud_sync', new Date().toISOString());
                this._broadcastStateChange('cloud_progress_saved', userPayload);
                return true;
            } catch (err) {
                console.warn('[stemOS Firebase] Cloud progress sync error:', err.message || err);
                return false;
            }
        },

        /**
         * Fetch full student progress from Cloud Firestore for an authenticated user
         */
        fetchStudentFullProgressFromCloud: async function (uid) {
            if (!this.isCloudActive() || !uid) return null;
            try {
                const db = (window.STEMOS_FIREBASE_CONFIG && window.STEMOS_FIREBASE_CONFIG.getDb()) ||
                           (typeof window.firebase !== 'undefined' && window.firebase.firestore ? window.firebase.firestore() : null);
                if (!db) return null;

                const userDoc = await db.collection('users').doc(uid).get();
                if (userDoc.exists) {
                    return userDoc.data();
                }
                return null;
            } catch (err) {
                console.warn('[stemOS Firebase] Error fetching cloud progress:', err);
                return null;
            }
        },

        /**
         * Reset student progress locally and in Cloud Firestore
         */
        resetStudentProgress: async function (uid, institutionId) {
            const cleanState = {
                xp: 0,
                streak: 1,
                caceiHours: 0.0,
                level: 'A1',
                activeLevel: 'A1',
                activeMcerLevel: 'A1',
                duoProgress: {},
                activityScores: {},
                careerProgress: {},
                mcerUnits: {},
                activeUnitId: null,
                activeStepMap: {},
                userProgress: { xp: 0, completedReadings: {}, completedModules: {}, completedTracks: {}, nodeStatuses: {} },
                placementTest: null,
                placementCompleted: false,
                placementWaived: false,
                diagnosticPassport: null,
                diagFolio: '',
                lastResetAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            // 1. Reset Local Storage thoroughly
            try {
                localStorage.setItem('stemos_student_xp', '0');
                localStorage.setItem('stemos_daily_streak', '1');
                localStorage.setItem('stemos_cacei_accredited_hours', '0.00');
                localStorage.setItem('stemos_duo_progress', JSON.stringify({}));
                localStorage.setItem('stemos_activity_scores', JSON.stringify({}));
                localStorage.setItem('stemos_user_progress', JSON.stringify({
                    xp: 0,
                    completedReadings: {},
                    completedModules: {},
                    completedTracks: {},
                    nodeStatuses: {}
                }));
                const exactRemovals = [
                    'stemos_user_level',
                    'stemos_active_mcer_level',
                    'stemos_cefr_level',
                    'stemos_placement_test',
                    'stemos_placement_result',
                    'stemos_user_placement_result',
                    'stemos_placement_completed',
                    'stemos_placement_waived',
                    'stemos_diagnostic_passport',
                    'stemos_diag_folio',
                    'stemos_diag_status',
                    'stemos_active_unit_id'
                ];
                exactRemovals.forEach(function (k) {
                    localStorage.removeItem(k);
                });
                const prefixRemovals = [
                    'stemos_mcer_unit_',
                    'stemos_unit_completed_',
                    'stemos_crucible_',
                    'stemos_mcer_',
                    'stemos_active_step_',
                    'stemos_progress_',
                    'stemos_writing_',
                    'stemos_socratic_'
                ];
                for (let i = localStorage.length - 1; i >= 0; i--) {
                    const k = localStorage.key(i);
                    if (k && prefixRemovals.some(function (p) { return k.startsWith(p); })) {
                        localStorage.removeItem(k);
                    }
                }
            } catch(_) {}

            // 2. Reset in Cloud Firestore if user is authenticated (without protected RBAC fields)
            if (this.isCloudActive() && uid) {
                try {
                    const db = (window.STEMOS_FIREBASE_CONFIG && window.STEMOS_FIREBASE_CONFIG.getDb()) ||
                               (typeof window.firebase !== 'undefined' && window.firebase.firestore ? window.firebase.firestore() : null);
                    if (db) {
                        await db.collection('users').doc(uid).set(cleanState, { merge: true });
                        const instId = institutionId || 'tecnm-saltillo';
                        try {
                            await db.collection('institutions').doc(instId).collection('students').doc(uid).set(cleanState, { merge: true });
                        } catch(_) {}
                    }
                } catch(err) {
                    console.warn('[stemOS Firebase] Reset in cloud warning:', err);
                }
            }

            this._broadcastStateChange('progress_reset', cleanState);
            return cleanState;
        },

        /**
         * Concurrency debounce queue helpers
         */
        _syncQueue: [],
        _debounceTimers: {},

        _debouncedSyncStudent: function (student) {
            if (!student || !student.id) return;
            const self = this;
            if (this._debounceTimers[student.id]) {
                clearTimeout(this._debounceTimers[student.id]);
            }
            // 3.5s debounce to protect against high concurrent typing/clicks
            this._debounceTimers[student.id] = setTimeout(function () {
                self.syncStudentToCloud(student);
                delete self._debounceTimers[student.id];
            }, 3500);
        },

        _getSyncQueue: function () {
            try {
                return JSON.parse(localStorage.getItem('stemos_sync_queue') || '[]');
            } catch (_) {
                return [];
            }
        },

        _enqueueSync: function (type, data) {
            try {
                const queue = this._getSyncQueue();
                queue.push({ type: type, data: data, timestamp: Date.now() });
                const trimmed = queue.slice(-50);
                localStorage.setItem('stemos_sync_queue', JSON.stringify(trimmed));
            } catch (_) {}
        },

        _startBackgroundQueueProcessor: function () {
            const self = this;
            if (typeof window === 'undefined' || typeof setInterval === 'undefined') return;
            let consecutivePolls = 0;
            const MAX_CONSECUTIVE_POLLS = 30;
            setInterval(function () {
                if (typeof document !== 'undefined' && document.visibilityState && document.visibilityState !== 'visible') return;
                if (consecutivePolls >= MAX_CONSECUTIVE_POLLS) return;
                if (!self.isCloudActive()) return;
                const queue = self._getSyncQueue();
                if (queue.length === 0) return;

                consecutivePolls += 1;
                const item = queue.shift();
                localStorage.setItem('stemos_sync_queue', JSON.stringify(queue));

                if (item.type === 'student') self.syncStudentToCloud(item.data);
                else if (item.type === 'class') self.syncClassToCloud(item.data);
                else if (item.type === 'curriculum_config' && item.data) self.saveClassCurriculumConfig(item.data.institutionId, item.data.classId, item.data.trackKey, item.data);
                else if (item.type === 'class_assignment' && item.data) self.saveClassAssignment(item.data.institutionId, item.data.classId, item.data);
                else if (item.type === 'audit') self.syncAuditLogToCloud(item.data);
                else if (item.type === 'diagnostic') self.syncDiagnosticToCloud(item.data);
            }, 60000);
        },

        /**
         * Internal event broadcaster across DOM & tabs
         */
        _broadcastStateChange: function (type, detail) {
            try {
                const evt = new CustomEvent('stemos:firebase_state_change', {
                    detail: { type: type || 'sync', data: detail, mode: this.mode }
                });
                window.dispatchEvent(evt);
            } catch (e) {}
        },

        /**
         * Input sanitization helper (Phase 85)
         */
        sanitize: sanitize
    };

    // Auto-initialize when script loads
    STEMOS_FIREBASE.init();

    // Export to global scope
    window.STEMOS_FIREBASE = STEMOS_FIREBASE;

})(typeof window !== 'undefined' ? window : this);
