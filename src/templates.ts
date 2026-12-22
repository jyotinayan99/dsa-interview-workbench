import { Attempt } from "./core";
export function starter(a: Attempt) {
  if (a.solve) return solveStarter(a.lang);
  const name = a.problem.method;
  if (name)
    return a.lang === "cpp"
      ? `#include <string>
using namespace std;

class Solution {
public:
    int ${name}(string s) {
        // Write your solution here
    }
};
`
      : `using System;

public class Solution
{
    public int ${name}(string s)
    {
        // Write your solution here
    }
}
`;
  return a.lang === "cpp"
    ? "#include <iostream>\nusing namespace std;\nint main() {\n    // Read stdin and print your answer\n}\n"
    : "using System;\n// Read stdin and print your answer\n";
}
export function wrap(a: Attempt, source: string) {
  if (a.solve) return source + solveDriver(a.lang);
  const method = a.problem.method;
  if (!method) return source;
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(method))
    throw Error("Invalid method name");
  return (
    source +
    (a.lang === "cpp"
      ? `
#include <iostream>
int main(){ std::string s; std::getline(std::cin,s); std::cout << Solution().${method}(s); }
`
      : `
class RepeatDriver { public static void Main() { System.Console.WriteLine(new Solution().${method}(System.Console.ReadLine() ?? "")); } }
`)
  );
}

// Pass the full case to user code, excluding only the runner's final newline.
export function solveStarter(lang: string) {
  return lang === "cpp"
    ? `#include <string>
#include <vector>
using namespace std;

class Solution {
public:
    string Solve(string input) {
        // Return the expected output as text.
    }
};
`
    : `using System;
using System.Linq;

public class Solution
{
    public string Solve(string input)
    {
        // Return the expected output as text.
    }
}
`;
}
export function solveDriver(lang: string) {
  return lang === "cpp"
    ? `
#include <iostream>
#include <iterator>
int main() {
 std::string input((std::istreambuf_iterator<char>(std::cin)), {});
 if(!input.empty() && input.back()=='\\n') input.pop_back();
 std::cout << Solution().Solve(input);
}
`
    : `
class RepeatDriver {
 public static void Main() {
 var text=System.Console.In.ReadToEnd();
 if(text.EndsWith("\\n")) text=text.Substring(0,text.Length-1);
 System.Console.Write(new Solution().Solve(text));
 }
}
`;
}
