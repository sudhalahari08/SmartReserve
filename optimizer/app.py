from flask import Flask, request, jsonify
from goal_programming import optimize

app = Flask(__name__)


@app.route("/optimize", methods=["POST"])
def run_optimizer():

    try:

        data = request.get_json()

        resources = data.get("resources", [])
        requests = data.get("requests", [])

        if not resources:
            return jsonify({
                "error": "Resources are required"
            }), 400

        if not requests:
            return jsonify({
                "error": "Booking requests are required"
            }), 400

        result = optimize(
            resources,
            requests
        )

        return jsonify(result)

    except Exception as error:

        print(error)

        return jsonify({
            "error": str(error)
        }), 500


if __name__ == "__main__":

    app.run(
        host="127.0.0.1",
        port=8000,
        debug=True
    )