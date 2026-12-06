# Coding conventions

- Always use braces for control-flow bodies, even when the body contains only one statement. This applies to `if`, `else if`, `else`, `for`, `foreach`, `while`, `do`, and similar constructs in languages that support braces.
- Put the body on separate lines rather than writing a single-line control-flow statement. Follow the surrounding language's brace placement style.
- Never compress a braced block onto one line, such as `if (condition) { DoSomething(); return; }`. Put each statement on its own line. In C#, put opening and closing braces on separate lines as well. Preferred C# formatting:

```csharp
if (context.User.Identity?.IsAuthenticated != true)
{
    context.Response.StatusCode = 401;
    return;
}
```

- In C#, separate each property declaration from the next with one blank line, including auto-properties.
- Apply convention to new and modified code, including tests.

# Temporary diagnostic files

- Store temporary build, test, and troubleshooting logs in the existing repository-root `.tmp` folder. Do not scatter `.log` files across project folders or create another folder for temporary diagnostic logs.
- Remove temporary diagnostic files created for a task after verification when they are no longer needed. Preserve unrelated files and existing test-runner report locations.

# Local mobile builds and UI tests

- Build only one mobile project at a time. Wait for its build process to finish before starting another mobile build, including builds started in background sessions.
- Do not run emulator UI tests while a mobile native build is running. Run tests for one app at a time after builds finish.
- Avoid overlapping mobile builds with other resource-intensive builds or test suites on the local PC. Lightweight source inspection and edits may continue while a build runs.
- Reuse existing build outputs and incremental caches when possible. Do not start duplicate builds or clean/rebuild projects without a specific reason.
- These limits apply to work on the local PC; independent GitHub Actions runners may build projects in parallel.
