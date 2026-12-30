import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import bcrypt from 'bcryptjs';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password, full_name, role, ...metadata } = body;

    if (!email || !password || !full_name || !role) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (role !== 'student' && role !== 'teacher') {
      return NextResponse.json({ error: 'Invalid role. Only student or teacher registration is allowed.' }, { status: 400 });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    // Check if user already exists
    const { data: existingUser } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (existingUser) {
      return NextResponse.json({ error: 'User with this email already exists' }, { status: 409 });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // Insert into users table (teachers require admin approval)
    const { data: newUser, error: userError } = await supabaseAdmin
      .from('users')
      .insert([
        {
          email: normalizedEmail,
          password_hash,
          full_name: String(full_name).trim(),
          role,
          is_active: true,
          is_approved: role === 'student'
        }
      ])
      .select()
      .single();

    if (userError || !newUser) {
      throw new Error(userError?.message || 'Failed to create user');
    }

    // Create profile in the respective table
    if (role === 'student') {
      const { error: studentError } = await supabaseAdmin
        .from('students')
        .insert([
          {
            id: newUser.id,
            full_name: String(full_name).trim(),
            email: normalizedEmail,
            phone: metadata.phone || '',
            country: metadata.country || '',
            age: metadata.age || 0,
            language: metadata.language || 'en'
          }
        ]);
      if (studentError) console.error('Student profile creation error:', studentError);
    } else if (role === 'teacher') {
      const { error: teacherError } = await supabaseAdmin
        .from('teachers')
        .insert([
          {
            id: newUser.id,
            full_name: String(full_name).trim(),
            email: normalizedEmail,
            phone: metadata.phone || '',
            specialization: metadata.specialization || 'General',
            status: 'pending'
          }
        ]);
      if (teacherError) console.error('Teacher profile creation error:', teacherError);
    }

    // Prepare response (omit sensitive data)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password_hash: _password_hash, ...safeUser } = newUser;

    return NextResponse.json({
      success: true,
      user: safeUser,
      message: 'Registration successful'
    });

  } catch (error) {
    console.error('Registration error:', error);
    const errorMessage = error instanceof Error ? error.message : 'An error occurred during registration';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
